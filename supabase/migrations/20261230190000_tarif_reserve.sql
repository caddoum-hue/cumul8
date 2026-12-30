-- Tarif réservé : un prix annuel accordé par l'administrateur à UN établissement (premier cas : BOOST, 119,88 € par an).
-- Le tarif public ne bouge pas. Le gérant concerné lit son tarif ; personne d'autre ne le voit et seul l'admin l'écrit.
create table public.billing_offers (
  establishment_id uuid primary key references public.establishments(id) on delete cascade,
  yearly_cents int not null check (yearly_cents between 100 and 19900), -- jamais plus cher que l'annuel public
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.billing_offers enable row level security;
revoke all on public.billing_offers from anon, authenticated;
grant select on public.billing_offers to authenticated, service_role;
create policy billing_offers_read on public.billing_offers for select to authenticated
  using (private.is_owner(establishment_id) or private.is_admin());

-- Accorde (montant) ou retire (null) le tarif. Refusé si un abonnement est en cours : son prix est déjà fixé chez Stripe,
-- et l'interface afficherait un montant différent de celui prélevé.
create or replace function public.admin_set_billing_offer(p_est uuid, p_yearly_cents int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_yearly_cents is not null and p_yearly_cents not between 100 and 19900 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  perform 1 from public.establishments where id = p_est for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if exists (select 1 from public.billing_subscriptions where establishment_id = p_est
             and stripe_status not in ('canceled', 'incomplete_expired')) then
    raise exception 'already_subscribed' using errcode = 'P0001';
  end if;
  if p_yearly_cents is null then
    delete from public.billing_offers where establishment_id = p_est;
  else
    insert into public.billing_offers (establishment_id, yearly_cents, created_by) values (p_est, p_yearly_cents, auth.uid())
    on conflict (establishment_id) do update set yearly_cents = excluded.yearly_cents, created_by = excluded.created_by, created_at = now();
  end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'admin.billing_offer', jsonb_build_object('yearly_cents', p_yearly_cents));
end $$;
revoke all on function public.admin_set_billing_offer(uuid, int) from public, anon;
grant execute on function public.admin_set_billing_offer(uuid, int) to authenticated;

-- Revenu mensuel d'un abonnement, en centimes : tient compte du tarif réservé.
create or replace function private.plan_monthly_cents(p_est uuid, p_plan text)
returns numeric language sql stable security definer set search_path = '' as $$
  select case p_plan when 'monthly' then 1990
    else coalesce((select o.yearly_cents from public.billing_offers o where o.establishment_id = p_est), 19900) / 12.0 end;
$$;
revoke all on function private.plan_monthly_cents(uuid, text) from public, anon, authenticated;

-- Trois fonctions reprises à l'identique de 20261224150000, sauf le montant mensuel.
create or replace function private.establishment_facts(p_est uuid)
returns table (trial_started_at timestamptz, first_stamp_at timestamptz, active_j7 boolean, paying boolean, mrr_cents int)
language sql stable security definer set search_path = '' as $$
  select e.trial_started_at,
    (select min(v.created_at) from public.loyalty_events v where v.establishment_id = e.id and v.kind = 'stamp'
       and not exists (select 1 from public.loyalty_events r where r.reverses_event_id = v.id)),
    -- Actif à J+7 : au moins un tampon réel (non annulé) enregistré 7 jours ou plus après le début de l'essai.
    e.trial_started_at is not null and exists (select 1 from public.loyalty_events v where v.establishment_id = e.id
       and v.kind = 'stamp' and v.created_at >= e.trial_started_at + interval '7 days'
       and not exists (select 1 from public.loyalty_events r where r.reverses_event_id = v.id)),
    private.subscription_paying(e.id),
    case when private.subscription_paying(e.id) then
      coalesce((select round(private.plan_monthly_cents(b.establishment_id, b.plan))::int
                from public.billing_subscriptions b where b.establishment_id = e.id limit 1), 0) else 0 end
  from public.establishments e where e.id = p_est and not e.is_demo;
$$;

create or replace function public.sales_dashboard(p_user uuid, p_include_tests boolean)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  is_adm boolean := private.is_admin();
  scope uuid;
  rows public.prospects[];
begin
  if not (private.is_sales() or is_adm) then raise exception 'forbidden' using errcode = '42501'; end if;
  if is_adm then scope := p_user; else scope := auth.uid(); end if;
  select coalesce(array_agg(p), '{}') into rows from public.prospects p
  where (scope is null or p.assigned_to = scope) and (coalesce(p_include_tests, false) or not p.is_test);
  return jsonb_build_object(
    'funnel', private.funnel(rows),
    'by_stage', coalesce((select jsonb_object_agg(stage, n) from (select r.stage, count(*) n from unnest(rows) r group by r.stage) s), '{}'::jsonb),
    'by_channel', coalesce((select jsonb_agg(private.funnel(g.rs) || jsonb_build_object('key', g.k) order by cardinality(g.rs) desc)
      from (select r.source k, array_agg(r) rs from unnest(rows) r group by r.source) g), '[]'::jsonb),
    'by_sector', coalesce((select jsonb_agg(private.funnel(g.rs) || jsonb_build_object('key', g.k) order by cardinality(g.rs) desc)
      from (select coalesce(r.sector, '') k, array_agg(r) rs from unnest(rows) r group by r.sector) g), '[]'::jsonb),
    'by_variant', coalesce((select jsonb_agg(private.funnel(g.rs) || jsonb_build_object('key', g.k) order by cardinality(g.rs) desc)
      from (select r.message_variant k, array_agg(r) rs from unnest(rows) r where r.message_variant is not null group by r.message_variant) g), '[]'::jsonb),
    'lost_reasons', coalesce((select jsonb_object_agg(coalesce(k, 'non_renseigne'), n) from (
      select r.lost_reason k, count(*) n from unnest(rows) r where r.stage = 'perdu' group by r.lost_reason) s), '{}'::jsonb),
    'by_sales', case when is_adm and scope is null then coalesce((select jsonb_agg(private.funnel(g.rs) || jsonb_build_object('key', g.k,
        'email', (select u.email from auth.users u where u.id = g.k),
        'overdue', (select count(*) from public.prospect_tasks t where t.assigned_to = g.k and t.done_at is null and t.due_on < current_date)))
      from (select r.assigned_to k, array_agg(r) rs from unnest(rows) r group by r.assigned_to) g), '[]'::jsonb) end,
    -- MRR réel : comptes commerçants liés aux prospects du périmètre, abonnement Stripe actif, hors démos.
    'mrr_cents', coalesce((select sum(f.mrr_cents) from unnest(rows) r, lateral private.establishment_facts(r.establishment_id) f
      where r.establishment_id is not null), 0),
    'linked', (select count(*) from unnest(rows) r where r.establishment_id is not null),
    'platform_mrr_cents', case when is_adm then (select coalesce(round(sum(private.plan_monthly_cents(b.establishment_id, b.plan))), 0)::int
      from public.establishments e join public.billing_subscriptions b on b.establishment_id = e.id
      where private.subscription_paying(e.id) and not e.is_demo) end,
    'tests', (select count(*) from public.prospects p where p.is_test and (scope is null or p.assigned_to = scope)),
    'tasks_overdue', (select count(*) from public.prospect_tasks t join public.prospects p on p.id = t.prospect_id
      where t.done_at is null and t.due_on < current_date and (scope is null or t.assigned_to = scope)
      and (coalesce(p_include_tests, false) or not p.is_test)),
    'tasks_today', (select count(*) from public.prospect_tasks t join public.prospects p on p.id = t.prospect_id
      where t.done_at is null and t.due_on = current_date and (scope is null or t.assigned_to = scope)
      and (coalesce(p_include_tests, false) or not p.is_test)),
    'interactions_7d', (select count(*) from public.prospect_history h join unnest(rows) r on r.id = h.prospect_id
      where h.action = 'interaction' and h.created_at > now() - interval '7 days'),
    'by_potential', coalesce((select jsonb_object_agg(coalesce(potential, '-'), n) from (
      select r.potential, count(*) n from unnest(rows) r where r.stage not in ('perdu', 'ne_plus_contacter') group by r.potential) s), '{}'::jsonb));
end $$;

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
    'subscriptions_active', (select count(*) from public.establishments e where private.subscription_paying(e.id) and not e.is_demo),
    'subscriptions_scheduled', (select count(*) from public.establishments e join public.billing_subscriptions b on b.establishment_id = e.id
                                where e.subscription_status = 'active' and b.stripe_status = 'trialing' and not b.cancel_at_period_end and not e.is_demo),
    'past_due', (select count(*) from public.establishments where subscription_status = 'past_due' and not is_demo),
    'canceled', (select count(*) from public.establishments where subscription_status = 'canceled' and not is_demo),
    'disabled', (select count(*) from public.establishments where status = 'disabled'),
    'drafts', (select count(*) from public.establishments where status = 'draft'),
    'mrr_cents', (select coalesce(round(sum(private.plan_monthly_cents(b.establishment_id, b.plan))), 0)::int
                  from public.billing_subscriptions b join public.establishments e on e.id = b.establishment_id
                  where private.subscription_paying(e.id) and not e.is_demo),
    'collected_cents', (select coalesce(sum(amount_paid_cents - amount_refunded_cents), 0) from public.billing_payments),
    'demo_requests_new', (select count(*) from public.demo_requests where status = 'new'),
    'prospects_by_stage', coalesce((select jsonb_object_agg(stage, n) from (select stage, count(*) n from public.prospects group by stage) s), '{}'::jsonb));
end $$;
