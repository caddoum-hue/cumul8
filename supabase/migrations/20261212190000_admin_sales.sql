-- Admin (fondateur, MFA obligatoire) et Sales (commerciaux). Aucun rôle auto-attribuable :
-- le premier administrateur est désigné à la main en base (voir docs/ADMIN.md).

create table public.platform_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('sales')),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, role)
);
alter table public.platform_roles enable row level security;
revoke all on public.platform_roles from anon, authenticated;

-- Administrateur = drapeau posé à la main ET session vérifiée en deux étapes (aal2).
create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_platform_admin from public.profiles p where p.id = auth.uid()), false)
     and coalesce(auth.jwt()->>'aal', '') = 'aal2';
$$;

create or replace function private.require_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

create or replace function private.is_sales()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_roles r where r.user_id = auth.uid() and r.role = 'sales' and r.revoked_at is null);
$$;

-- Statut d'accès de l'utilisateur courant (pour l'interface uniquement ; chaque fonction revérifie).
create or replace function public.my_platform_access()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'admin_flag', coalesce((select p.is_platform_admin from public.profiles p where p.id = auth.uid()), false),
    'admin', private.is_admin(),
    'sales', private.is_sales());
$$;

-- ---------------------------------------------------------------------------
-- Prospects (Sales)
-- ---------------------------------------------------------------------------
create table public.prospects (
  id uuid primary key default gen_random_uuid(),
  business_name text not null check (char_length(business_name) between 2 and 120),
  sector text check (char_length(sector) <= 40),
  city text check (char_length(city) <= 80),
  contact_name text check (char_length(contact_name) <= 80),
  contact text check (char_length(contact) <= 120), -- coordonnées professionnelles minimales
  source text not null default 'terrain' check (source in ('terrain', 'site', 'recommandation', 'autre')),
  do_not_contact boolean not null default false,
  stage text not null default 'a_contacter' check (stage in ('a_contacter', 'demo', 'pilote', 'payant_verifie', 'perdu')),
  notes text check (char_length(notes) <= 2000),
  next_action text check (char_length(next_action) <= 200),
  next_action_on date,
  -- Attribution : verrouillée une fois au stade pilote (avant conversion) ; seul Admin la modifie ensuite.
  assigned_to uuid references auth.users(id),
  attribution_locked_at timestamptz,
  demo_request_id uuid unique references public.demo_requests(id),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index prospects_assigned_idx on public.prospects (assigned_to, stage);
alter table public.prospects enable row level security;
revoke all on public.prospects from anon, authenticated;
grant select on public.prospects to authenticated;
create policy prospects_sales_read on public.prospects for select to authenticated
  using ((assigned_to = (select auth.uid()) and private.is_sales()) or private.is_admin());

create table public.prospect_history (
  id bigint generated always as identity primary key,
  prospect_id uuid not null references public.prospects(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.prospect_history enable row level security;
revoke all on public.prospect_history from anon, authenticated;
grant select on public.prospect_history to authenticated;
create policy prospect_history_read on public.prospect_history for select to authenticated
  using (private.is_admin() or exists (select 1 from public.prospects p where p.id = prospect_id
         and p.assigned_to = (select auth.uid()) and private.is_sales()));
create trigger prospect_history_immutable before update or delete on public.prospect_history
  for each row execute function private.forbid_mutation();

create or replace function public.sales_upsert_prospect(
  p_id uuid, p_business text, p_sector text, p_city text, p_contact_name text, p_contact text,
  p_source text, p_do_not_contact boolean, p_stage text, p_notes text, p_next_action text, p_next_action_on date
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cur public.prospects;
  pid uuid;
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.prospects (business_name, sector, city, contact_name, contact, source, do_not_contact, stage,
                                  notes, next_action, next_action_on, assigned_to, created_by,
                                  attribution_locked_at)
    values (trim(p_business), nullif(trim(p_sector), ''), nullif(trim(p_city), ''), nullif(trim(p_contact_name), ''),
            nullif(trim(p_contact), ''), p_source, p_do_not_contact, p_stage, nullif(trim(p_notes), ''),
            nullif(trim(p_next_action), ''), p_next_action_on, uid, uid,
            case when p_stage in ('pilote', 'payant_verifie') then now() end)
    returning id into pid;
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (pid, uid, 'create', jsonb_build_object('stage', p_stage));
    return pid;
  end if;
  select * into cur from public.prospects where id = p_id for update;
  if cur.id is null or (cur.assigned_to is distinct from uid and not private.is_admin()) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  -- « Payant vérifié » ne peut être posé que par Admin (vérification de l'encaissement).
  if p_stage = 'payant_verifie' and cur.stage <> 'payant_verifie' and not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.prospects set
    business_name = trim(p_business), sector = nullif(trim(p_sector), ''), city = nullif(trim(p_city), ''),
    contact_name = nullif(trim(p_contact_name), ''), contact = case when p_do_not_contact then null else nullif(trim(p_contact), '') end,
    source = p_source, do_not_contact = p_do_not_contact, stage = p_stage, notes = nullif(trim(p_notes), ''),
    next_action = nullif(trim(p_next_action), ''), next_action_on = p_next_action_on, updated_at = now(),
    attribution_locked_at = coalesce(attribution_locked_at, case when p_stage in ('pilote', 'payant_verifie') then now() end)
  where id = p_id;
  if cur.stage <> p_stage then
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (p_id, uid, 'stage', jsonb_build_object('from', cur.stage, 'to', p_stage));
  end if;
  return p_id;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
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
    -- MRR HT en centimes : branché sur les abonnements Stripe vérifiés (tranche Stripe). 0 tant qu'aucun.
    'mrr_cents', 0,
    'demo_requests_new', (select count(*) from public.demo_requests where status = 'new'),
    'prospects_by_stage', coalesce((select jsonb_object_agg(stage, n) from (select stage, count(*) n from public.prospects group by stage) s), '{}'::jsonb));
end $$;

create or replace function public.admin_list_establishments()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  -- Aucune donnée de porteur de carte : uniquement le commerce et le contact professionnel du gérant.
  return coalesce((select jsonb_agg(row_to_json(x) order by x.created_at desc) from (
    select e.id, e.name, e.city, e.sector, e.status, e.subscription_status, e.trial_ends_at, e.created_at, e.is_demo,
           (select u.email from public.memberships m join auth.users u on u.id = m.user_id
             where m.establishment_id = e.id and m.role = 'owner' and m.revoked_at is null limit 1) as owner_email,
           (select count(*) from public.cards c where c.establishment_id = e.id) as cards,
           (select count(*) from public.loyalty_events v where v.establishment_id = e.id and v.kind = 'stamp') as stamps
    from public.establishments e) x), '[]'::jsonb);
end $$;

-- Désactivation / réactivation, sans effacement.
create or replace function public.admin_set_establishment_status(p_est uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare old text;
begin
  perform private.require_admin();
  if p_status not in ('active', 'disabled') or coalesce(trim(p_reason), '') = '' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  select status into old from public.establishments where id = p_est for update;
  if old is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  if old = 'draft' and p_status = 'active' then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  update public.establishments set status = p_status where id = p_est;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'admin.establishment_status', jsonb_build_object('from', old, 'to', p_status, 'reason', trim(p_reason)));
end $$;

create or replace function public.admin_list_demo_requests()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(row_to_json(d) order by d.created_at desc) from (
    select id, business_name, contact_name, contact, sector, status, created_at from public.demo_requests) d), '[]'::jsonb);
end $$;

create or replace function public.admin_list_sales()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'email', u.email, 'revoked_at', r.revoked_at,
      'prospects', (select count(*) from public.prospects p where p.assigned_to = r.user_id)))
    from public.platform_roles r join auth.users u on u.id = r.user_id where r.role = 'sales'), '[]'::jsonb);
end $$;

-- Attribution d'un rôle commercial à un compte existant (par email).
create or replace function public.admin_grant_sales(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  perform private.require_admin();
  select id into uid from auth.users where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if uid is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.platform_roles (user_id, role, granted_by) values (uid, 'sales', auth.uid())
  on conflict (user_id, role) do update set revoked_at = null, granted_by = auth.uid();
  insert into public.audit_log (actor_user_id, action, details) values (auth.uid(), 'admin.grant_sales', jsonb_build_object('user', uid));
end $$;

create or replace function public.admin_revoke_sales(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.platform_roles set revoked_at = now() where user_id = p_user and role = 'sales' and revoked_at is null;
  insert into public.audit_log (actor_user_id, action, details) values (auth.uid(), 'admin.revoke_sales', jsonb_build_object('user', p_user));
end $$;

-- Distribution d'une demande de démo entrante à un commercial : crée le prospect attribué.
create or replace function public.admin_assign_demo_request(p_request uuid, p_sales uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  d public.demo_requests;
  pid uuid;
begin
  perform private.require_admin();
  if not exists (select 1 from public.platform_roles where user_id = p_sales and role = 'sales' and revoked_at is null) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  select * into d from public.demo_requests where id = p_request for update;
  if d.id is null or d.status <> 'new' then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.prospects (business_name, sector, contact_name, contact, source, stage, assigned_to, created_by, demo_request_id)
  values (d.business_name, d.sector, d.contact_name, d.contact, 'site', 'a_contacter', p_sales, auth.uid(), d.id)
  returning id into pid;
  update public.demo_requests set status = 'assigned', assigned_to = p_sales where id = d.id;
  insert into public.prospect_history (prospect_id, actor_user_id, action, details)
  values (pid, auth.uid(), 'assign', jsonb_build_object('to', p_sales, 'demo_request', d.id));
  return pid;
end $$;

-- Changement d'attribution (litige) : Admin uniquement, toujours historisé.
create or replace function public.admin_reassign_prospect(p_prospect uuid, p_sales uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare old uuid;
begin
  perform private.require_admin();
  if coalesce(trim(p_reason), '') = '' then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select assigned_to into old from public.prospects where id = p_prospect for update;
  update public.prospects set assigned_to = p_sales, updated_at = now() where id = p_prospect;
  insert into public.prospect_history (prospect_id, actor_user_id, action, details)
  values (p_prospect, auth.uid(), 'reassign', jsonb_build_object('from', old, 'to', p_sales, 'reason', trim(p_reason)));
end $$;

revoke all on all functions in schema public from public, anon;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.member_role(uuid), private.is_member(uuid), private.is_owner(uuid),
  private.is_admin(), private.is_sales() to authenticated;
grant execute on function public.public_establishment(text), public.create_card(text), public.card_view(text, boolean),
  public.card_issue_short_code(text), public.recover_card(text, text), public.submit_demo_request(text, text, text, text, text)
  to anon;
revoke execute on function public.my_platform_access(), public.sales_upsert_prospect(uuid, text, text, text, text, text, text, boolean, text, text, text, date),
  public.admin_overview(), public.admin_list_establishments(), public.admin_set_establishment_status(uuid, text, text),
  public.admin_list_demo_requests(), public.admin_list_sales(), public.admin_grant_sales(text), public.admin_revoke_sales(uuid),
  public.admin_assign_demo_request(uuid, uuid), public.admin_reassign_prospect(uuid, uuid, text) from public, anon;
grant execute on function public.my_platform_access(), public.sales_upsert_prospect(uuid, text, text, text, text, text, text, boolean, text, text, text, date),
  public.admin_overview(), public.admin_list_establishments(), public.admin_set_establishment_status(uuid, text, text),
  public.admin_list_demo_requests(), public.admin_list_sales(), public.admin_grant_sales(text), public.admin_revoke_sales(uuid),
  public.admin_assign_demo_request(uuid, uuid), public.admin_reassign_prospect(uuid, uuid, text) to authenticated;

-- La lecture des demandes de démo exige désormais la MFA (aal2).
drop policy demo_requests_admin_read on public.demo_requests;
create policy demo_requests_admin_read on public.demo_requests for select to authenticated using (private.is_admin());
