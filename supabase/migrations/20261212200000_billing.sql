-- Facturation Stripe (mode test d'abord). Écritures uniquement par le webhook serveur (rôle service_role),
-- après vérification de signature. Jamais d'activation sur simple redirection de succès.

create table public.billing_subscriptions (
  establishment_id uuid primary key references public.establishments(id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  plan text not null check (plan in ('monthly', 'yearly')),
  stripe_status text not null,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  last_event_created timestamptz not null, -- protège contre les événements reçus dans le désordre
  updated_at timestamptz not null default now()
);

create table public.stripe_events (
  id text primary key,          -- identifiant d'événement Stripe : déduplication
  type text not null,
  created timestamptz not null,
  received_at timestamptz not null default now()
);

create table public.billing_payments (
  id text primary key,          -- identifiant de facture Stripe
  establishment_id uuid references public.establishments(id) on delete set null,
  amount_paid_cents int not null check (amount_paid_cents >= 0),
  amount_refunded_cents int not null default 0 check (amount_refunded_cents >= 0),
  currency text not null,
  paid_at timestamptz not null
);

alter table public.billing_subscriptions enable row level security;
alter table public.stripe_events enable row level security;
alter table public.billing_payments enable row level security;
revoke all on public.billing_subscriptions, public.stripe_events, public.billing_payments from anon, authenticated;
grant select on public.billing_subscriptions to authenticated;
create policy billing_owner_read on public.billing_subscriptions for select to authenticated
  using (private.is_owner(establishment_id) or private.is_admin());

-- Enregistre l'événement ; false s'il a déjà été traité (webhook dupliqué).
create or replace function public.billing_record_event(p_id text, p_type text, p_created timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.stripe_events (id, type, created) values (p_id, p_type, p_created);
  return true;
exception when unique_violation then
  return false;
end $$;

create or replace function public.billing_apply_subscription(
  p_est uuid, p_customer text, p_subscription text, p_plan text, p_status text,
  p_period_end timestamptz, p_cancel_at_period_end boolean, p_event_created timestamptz
) returns text language plpgsql security definer set search_path = '' as $$
declare
  cur public.billing_subscriptions;
  mapped text;
begin
  if not exists (select 1 from public.establishments where id = p_est) then return 'unknown_establishment'; end if;
  select * into cur from public.billing_subscriptions where establishment_id = p_est for update;
  if cur.establishment_id is not null and cur.last_event_created > p_event_created then
    return 'stale'; -- événement plus ancien que l'état connu : ignoré
  end if;
  insert into public.billing_subscriptions as b (establishment_id, stripe_customer_id, stripe_subscription_id, plan, stripe_status,
                                                 current_period_end, cancel_at_period_end, last_event_created)
  values (p_est, p_customer, p_subscription, p_plan, p_status, p_period_end, p_cancel_at_period_end, p_event_created)
  on conflict (establishment_id) do update set
    stripe_customer_id = excluded.stripe_customer_id, stripe_subscription_id = excluded.stripe_subscription_id,
    plan = excluded.plan, stripe_status = excluded.stripe_status, current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end, last_event_created = excluded.last_event_created, updated_at = now();
  mapped := case
    when p_status in ('active', 'trialing') then 'active'
    when p_status in ('past_due', 'unpaid', 'incomplete') then 'past_due'
    when p_status in ('canceled', 'incomplete_expired') then 'canceled'
    else 'none' end;
  update public.establishments set subscription_status = mapped where id = p_est;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, null, 'billing.subscription', jsonb_build_object('status', p_status, 'plan', p_plan));
  return 'applied';
end $$;

create or replace function public.billing_record_payment(p_invoice text, p_est uuid, p_amount int, p_currency text, p_paid_at timestamptz)
returns void language sql security definer set search_path = '' as $$
  insert into public.billing_payments (id, establishment_id, amount_paid_cents, currency, paid_at)
  values (p_invoice, p_est, p_amount, p_currency, p_paid_at)
  on conflict (id) do nothing;
$$;

create or replace function public.billing_record_refund(p_invoice text, p_refunded int)
returns void language sql security definer set search_path = '' as $$
  update public.billing_payments set amount_refunded_cents = greatest(amount_refunded_cents, p_refunded) where id = p_invoice;
$$;

revoke all on function public.billing_record_event(text, text, timestamptz),
  public.billing_apply_subscription(uuid, text, text, text, text, timestamptz, boolean, timestamptz),
  public.billing_record_payment(text, uuid, int, text, timestamptz), public.billing_record_refund(text, int)
  from public, anon, authenticated;
grant execute on function public.billing_record_event(text, text, timestamptz),
  public.billing_apply_subscription(uuid, text, text, text, text, timestamptz, boolean, timestamptz),
  public.billing_record_payment(text, uuid, int, text, timestamptz), public.billing_record_refund(text, int)
  to service_role;

-- MRR HT réel : abonnements actifs (mensuels + annuels / 12), hors démo. Prix en centimes (19,90 € / 199 €).
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'establishments_total', (select count(*) from public.establishments where not is_demo),
    'pilots_in_trial', (select count(*) from public.establishments where status = 'active' and not is_demo
                          and subscription_status <> 'active' and trial_ends_at > now()),
    'trial_ended', (select count(*) from public.establishments where status = 'active' and not is_demo
                     and subscription_status <> 'active' and trial_ends_at <= now()),
    'subscriptions_active', (select count(*) from public.establishments where subscription_status = 'active' and not is_demo),
    'past_due', (select count(*) from public.establishments where subscription_status = 'past_due' and not is_demo),
    'canceled', (select count(*) from public.establishments where subscription_status = 'canceled' and not is_demo),
    'disabled', (select count(*) from public.establishments where status = 'disabled'),
    'drafts', (select count(*) from public.establishments where status = 'draft'),
    'mrr_cents', (select coalesce(round(sum(case b.plan when 'monthly' then 1990 else 19900 / 12.0 end)), 0)::int
                  from public.billing_subscriptions b join public.establishments e on e.id = b.establishment_id
                  where e.subscription_status = 'active' and not e.is_demo),
    'collected_cents', (select coalesce(sum(amount_paid_cents - amount_refunded_cents), 0) from public.billing_payments),
    'demo_requests_new', (select count(*) from public.demo_requests where status = 'new'),
    'prospects_by_stage', coalesce((select jsonb_object_agg(stage, n) from (select stage, count(*) n from public.prospects group by stage) s), '{}'::jsonb));
end $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;
