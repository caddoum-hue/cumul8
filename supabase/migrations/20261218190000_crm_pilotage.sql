-- CRM v2 (mission 6) : étapes alignées sur le parcours commercial voulu par Kader, variante de message,
-- motif de refus, prospects de test séparés, lien prospect ↔ compte commerçant pour mesurer les vraies étapes
-- (premier vrai tampon, actif à J+7, payant) et le MRR réel, tableau de bord par canal, métier et variante.

-- ---------------------------------------------------------------------------
-- Étapes : + « interesse » ; « rendez_vous » devient « demo_realisee » (Démonstration réalisée).
-- Libellés (application) : Maquette demandée / envoyée, Essai commencé, Premier véritable tampon,
-- Commerce actif à J+7, Client payant.
-- ---------------------------------------------------------------------------
create or replace function private.stage_rank(p_stage text)
returns smallint language sql immutable set search_path = '' as $$
  select case p_stage
    when 'a_qualifier' then 0 when 'a_contacter' then 1 when 'contacte' then 2 when 'reponse_recue' then 3
    when 'interesse' then 4 when 'demo_demandee' then 5 when 'demo_envoyee' then 6 when 'demo_realisee' then 7
    when 'essai_active' then 8 when 'premier_client' then 9 when 'actif' then 10 when 'abonnement_payant' then 11 end::smallint;
$$;

alter table public.prospects drop constraint prospects_stage_check;
-- Rangs existants : tout ce qui était à partir de « demo_demandee » (ancien rang 4) recule d'un cran.
update public.prospects set furthest_rank = furthest_rank + 1 where furthest_rank >= 4;
update public.prospects set stage = 'demo_realisee' where stage = 'rendez_vous';
alter table public.prospects add constraint prospects_stage_check check (stage in (
  'a_qualifier', 'a_contacter', 'contacte', 'reponse_recue', 'interesse', 'demo_demandee', 'demo_envoyee', 'demo_realisee',
  'essai_active', 'premier_client', 'actif', 'abonnement_payant', 'perdu', 'ne_plus_contacter'));

alter table public.prospects
  add column message_variant text check (char_length(message_variant) <= 60),
  add column lost_reason text check (lost_reason in ('prix', 'deja_equipe', 'carte_papier', 'pas_le_temps', 'caisse',
    'clients_nutiliseront_pas', 'associe', 'pas_interesse', 'ferme_injoignable', 'autre')),
  add column is_test boolean not null default false,
  -- Compte commerçant créé par ce prospect (posé par Admin) : sert aux étapes mesurées et au MRR réel.
  add column establishment_id uuid unique references public.establishments(id) on delete set null;
create index prospects_establishment_idx on public.prospects (establishment_id) where establishment_id is not null;

-- ---------------------------------------------------------------------------
-- Faits mesurés sur le compte commerçant lié (jamais sur une démo).
-- ---------------------------------------------------------------------------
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
    e.subscription_status = 'active',
    case when e.subscription_status = 'active' then
      coalesce((select round(case b.plan when 'monthly' then 1990 else 19900 / 12.0 end)::int
                from public.billing_subscriptions b where b.establishment_id = e.id limit 1), 0) else 0 end
  from public.establishments e where e.id = p_est and not e.is_demo;
$$;

-- Étape la plus avancée prouvée par le compte lié (null si rien).
create or replace function private.measured_stage(p_est uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case when f.paying then 'abonnement_payant' when f.active_j7 then 'actif'
              when f.first_stamp_at is not null then 'premier_client' when f.trial_started_at is not null then 'essai_active' end
  from private.establishment_facts(p_est) f;
$$;

-- Fait avancer (jamais reculer) les prospects liés de l'appelant d'après les vraies données. Historisé.
create or replace function public.sales_sync_linked()
returns int language plpgsql security definer set search_path = '' as $$
declare
  p record;
  target text;
  n int := 0;
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  for p in select * from public.prospects where establishment_id is not null and opposed_at is null
             and (assigned_to = auth.uid() or private.is_admin()) for update loop
    target := private.measured_stage(p.establishment_id);
    if target is not null and private.stage_rank(target) > coalesce(private.stage_rank(p.stage), -1)
       and private.stage_rank(target) >= p.furthest_rank then
      update public.prospects set stage = target, furthest_rank = private.stage_rank(target), updated_at = now(),
        attribution_locked_at = coalesce(attribution_locked_at, now()) where id = p.id;
      insert into public.prospect_history (prospect_id, actor_user_id, action, details)
      values (p.id, auth.uid(), 'stage', jsonb_build_object('from', p.stage, 'to', target, 'measured', true));
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Admin : rattacher (ou détacher) le compte commerçant d'un prospect.
create or replace function public.admin_link_establishment(p_prospect uuid, p_est uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_est is not null and not exists (select 1 from public.establishments where id = p_est and not is_demo) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  update public.prospects set establishment_id = p_est, updated_at = now() where id = p_prospect;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.prospect_history (prospect_id, actor_user_id, action, details)
  values (p_prospect, auth.uid(), 'link', jsonb_build_object('establishment', p_est));
exception when unique_violation then raise exception 'already_linked' using errcode = 'P0001';
end $$;

-- Admin : comptes commerçants réels non encore rattachés (pour le sélecteur de la fiche).
create or replace function public.admin_unlinked_establishments()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'city', e.city) order by e.name)
    from public.establishments e where not e.is_demo
      and not exists (select 1 from public.prospects p where p.establishment_id = e.id)), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------
-- Fonctions réécrites (rangs symboliques, nouveaux champs)
-- ---------------------------------------------------------------------------
create or replace function public.sales_save_prospect(p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  is_adm boolean := private.is_admin();
  cur public.prospects;
  pid uuid;
  v_stage text := coalesce(nullif(p_data->>'stage', ''), 'a_qualifier');
  v_oppose boolean := coalesce((p_data->>'do_not_contact')::boolean, false);
  v_rank smallint;
  dup record;
begin
  if not (private.is_sales() or is_adm) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is not null then
    select * into cur from public.prospects where id = p_id for update;
    if cur.id is null or (cur.assigned_to is distinct from uid and not is_adm) then
      raise exception 'not_found' using errcode = 'P0001';
    end if;
    -- Une opposition enregistrée ne peut être levée que par Admin (demande écrite du commerçant).
    if (cur.opposed_at is not null) and not is_adm then v_oppose := true; end if;
  end if;
  if v_oppose then v_stage := 'ne_plus_contacter'; end if;
  -- « Abonnement payant » : posé uniquement par Admin, après vérification de l'encaissement.
  if v_stage = 'abonnement_payant' and cur.stage is distinct from 'abonnement_payant' and not is_adm then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_rank := private.stage_rank(v_stage);

  if p_id is null then
    select * into dup from private.prospect_duplicate(p_data->>'business_name', p_data->>'postal_code', p_data->>'city',
      p_data->>'phone', p_data->>'email', p_data->>'website', p_data->>'instagram', null);
    if dup.id is not null then raise exception 'prospect_duplicate' using errcode = 'P0001'; end if;
    insert into public.prospects (business_name, created_by, assigned_to, stage, source)
    values (trim(p_data->>'business_name'), uid, uid, v_stage, coalesce(nullif(p_data->>'source', ''), 'terrain'))
    returning * into cur;
    pid := cur.id;
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (pid, uid, 'create', jsonb_build_object('stage', v_stage));
  else
    pid := p_id;
  end if;

  update public.prospects set
    business_name = trim(p_data->>'business_name'),
    sector = nullif(trim(p_data->>'sector'), ''), city = nullif(trim(p_data->>'city'), ''),
    district = nullif(trim(p_data->>'district'), ''), address = nullif(trim(p_data->>'address'), ''),
    postal_code = nullif(trim(p_data->>'postal_code'), ''),
    latitude = nullif(p_data->>'latitude', '')::numeric, longitude = nullif(p_data->>'longitude', '')::numeric,
    website = nullif(trim(p_data->>'website'), ''),
    instagram = case when v_oppose then null else nullif(trim(p_data->>'instagram'), '') end,
    phone = case when v_oppose then null else nullif(trim(p_data->>'phone'), '') end,
    email = case when v_oppose then null else nullif(lower(trim(p_data->>'email')), '') end,
    contact_name = case when v_oppose then null else nullif(trim(p_data->>'contact_name'), '') end,
    contact = case when v_oppose then null else contact end,
    data_source = nullif(trim(p_data->>'data_source'), ''), source_url = nullif(trim(p_data->>'source_url'), ''),
    verified_on = nullif(p_data->>'verified_on', '')::date,
    potential = nullif(p_data->>'potential', ''), potential_reason = nullif(trim(p_data->>'potential_reason'), ''),
    route = nullif(trim(p_data->>'route'), ''),
    source = coalesce(nullif(p_data->>'source', ''), 'terrain'),
    stage = v_stage,
    do_not_contact = v_oppose,
    opposed_at = case when v_oppose then coalesce(opposed_at, now()) else null end,
    objections = nullif(trim(p_data->>'objections'), ''), notes = nullif(trim(p_data->>'notes'), ''),
    next_action = case when v_oppose then null else nullif(trim(p_data->>'next_action'), '') end,
    next_action_on = case when v_oppose then null else nullif(p_data->>'next_action_on', '')::date end,
    demo_url = nullif(trim(p_data->>'demo_url'), ''),
    message_variant = nullif(trim(p_data->>'message_variant'), ''),
    lost_reason = case when v_stage = 'perdu' then nullif(p_data->>'lost_reason', '') end,
    is_test = coalesce((p_data->>'is_test')::boolean, false),
    establishment_id = case when is_adm and p_data ? 'establishment_id' then nullif(p_data->>'establishment_id', '')::uuid else establishment_id end,
    furthest_rank = greatest(furthest_rank, coalesce(v_rank, 0)),
    attribution_locked_at = coalesce(attribution_locked_at, case when v_rank >= private.stage_rank('essai_active') then now() end),
    updated_at = now()
  where id = pid;

  -- Clés calculées sur les valeurs saisies, avant effacement éventuel (opposition).
  insert into private.prospect_keys (prospect_id, kind, value)
  select pid, k.kind, k.value from private.prospect_key_list(p_data->>'business_name', p_data->>'postal_code', p_data->>'city',
    p_data->>'phone', p_data->>'email', p_data->>'website', p_data->>'instagram') k
  on conflict do nothing;
  if p_id is not null and cur.stage <> v_stage then
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (pid, uid, 'stage', jsonb_build_object('from', cur.stage, 'to', v_stage));
  end if;
  if v_oppose and (p_id is null or cur.opposed_at is null) then
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (pid, uid, 'opposition', '{}'::jsonb);
    delete from public.prospect_tasks where prospect_id = pid and done_at is null;
  end if;
  return pid;
exception
  when check_violation or invalid_text_representation or datetime_field_overflow or invalid_datetime_format
    or numeric_value_out_of_range or foreign_key_violation or unique_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;


drop function public.sales_log_interaction(uuid, text, text, text);
create or replace function public.sales_log_interaction(p_prospect uuid, p_kind text, p_summary text, p_stage text, p_variant text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cur public.prospects;
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind not in ('appel', 'email', 'dm', 'visite', 'rendez_vous', 'reponse', 'autre')
     or char_length(coalesce(p_summary, '')) > 1000 or char_length(coalesce(p_variant, '')) > 60 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  select * into cur from public.prospects where id = p_prospect for update;
  if cur.id is null or (cur.assigned_to is distinct from uid and not private.is_admin()) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if cur.opposed_at is not null and p_kind <> 'reponse' then raise exception 'prospect_opposed' using errcode = 'P0001'; end if;
  insert into public.prospect_history (prospect_id, actor_user_id, action, details)
  values (p_prospect, uid, 'interaction', jsonb_strip_nulls(jsonb_build_object('kind', p_kind,
    'summary', nullif(trim(coalesce(p_summary, '')), ''), 'variant', nullif(trim(coalesce(p_variant, '')), ''))));
  -- La variante du premier message sortant est retenue sur la fiche (mesure du taux de réponse par variante).
  update public.prospects set last_interaction_at = now(), updated_at = now(),
    message_variant = coalesce(message_variant, case when p_kind <> 'reponse' then nullif(trim(coalesce(p_variant, '')), '') end)
  where id = p_prospect;
  if coalesce(p_stage, '') <> '' and p_stage <> cur.stage then
    if p_stage in ('abonnement_payant', 'ne_plus_contacter') or private.stage_rank(p_stage) is null and p_stage <> 'perdu' then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
    update public.prospects set stage = p_stage,
      furthest_rank = greatest(furthest_rank, coalesce(private.stage_rank(p_stage), 0)),
      attribution_locked_at = coalesce(attribution_locked_at, case when private.stage_rank(p_stage) >= private.stage_rank('essai_active') then now() end)
    where id = p_prospect;
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (p_prospect, uid, 'stage', jsonb_build_object('from', cur.stage, 'to', p_stage));
  end if;
end $$;

create or replace function public.sales_import_prospects(p_rows jsonb, p_dry_run boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  batch uuid := gen_random_uuid();
  r jsonb;
  n bigint;
  dup record;
  seen text[] := '{}';
  keys text[];
  pid uuid;
  v_stage text;
  v_oppose boolean;
  results jsonb := '[]'::jsonb;
  inserted int := 0;
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 1000 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  for r, n in select e, o from jsonb_array_elements(p_rows) with ordinality as x(e, o) loop
    select array_agg(k.kind || ':' || k.value) into keys
    from private.prospect_key_list(r->>'business_name', r->>'postal_code', r->>'city', r->>'phone', r->>'email', r->>'website', r->>'instagram') k;
    select * into dup from private.prospect_duplicate(r->>'business_name', r->>'postal_code', r->>'city',
      r->>'phone', r->>'email', r->>'website', r->>'instagram', null);
    if dup.id is not null then
      results := results || jsonb_build_object('line', coalesce((r->>'line')::int, n), 'status', 'duplicate',
        'reason', case when dup.opposed then 'opposition' else dup.kind end,
        'owner', case when dup.assigned_to = uid then 'me' else 'other' end);
      continue;
    end if;
    if keys && seen then
      results := results || jsonb_build_object('line', coalesce((r->>'line')::int, n), 'status', 'duplicate', 'reason', 'file');
      continue;
    end if;
    seen := seen || coalesce(keys, '{}');
    v_oppose := coalesce((r->>'do_not_contact')::boolean, false);
    v_stage := case when v_oppose then 'ne_plus_contacter' else coalesce(nullif(r->>'stage', ''), 'a_qualifier') end;
    if v_stage = 'abonnement_payant' or private.stage_rank(v_stage) is null and v_stage not in ('perdu', 'ne_plus_contacter') then
      results := results || jsonb_build_object('line', coalesce((r->>'line')::int, n), 'status', 'error', 'reason', 'stage');
      continue;
    end if;
    begin
      insert into public.prospects (business_name, sector, city, district, address, postal_code, latitude, longitude,
        website, instagram, phone, email, data_source, source_url, verified_on, potential, potential_reason, route,
        source, stage, do_not_contact, opposed_at, last_interaction_at, next_action, objections, notes, demo_url,
        furthest_rank, attribution_locked_at, assigned_to, created_by, import_batch, message_variant, lost_reason, is_test)
      values (trim(r->>'business_name'), nullif(r->>'sector', ''), nullif(r->>'city', ''), nullif(r->>'district', ''),
        nullif(r->>'address', ''), nullif(r->>'postal_code', ''), nullif(r->>'latitude', '')::numeric,
        nullif(r->>'longitude', '')::numeric, nullif(r->>'website', ''),
        case when v_oppose then null else nullif(r->>'instagram', '') end,
        case when v_oppose then null else nullif(r->>'phone', '') end,
        case when v_oppose then null else nullif(lower(r->>'email'), '') end,
        nullif(r->>'data_source', ''), nullif(r->>'source_url', ''), nullif(r->>'verified_on', '')::date,
        nullif(r->>'potential', ''), nullif(r->>'potential_reason', ''), nullif(r->>'route', ''),
        coalesce(nullif(r->>'source', ''), 'terrain'), v_stage, v_oppose, case when v_oppose then now() end,
        nullif(r->>'last_interaction_on', '')::date, case when v_oppose then null else nullif(r->>'next_action', '') end,
        nullif(r->>'objections', ''), nullif(r->>'notes', ''), nullif(r->>'demo_url', ''),
        coalesce(private.stage_rank(v_stage), 0), case when private.stage_rank(v_stage) >= private.stage_rank('essai_active') then now() end,
        uid, uid, batch, nullif(r->>'message_variant', ''),
        case when v_stage = 'perdu' then nullif(r->>'lost_reason', '') end, coalesce((r->>'is_test')::boolean, false))
      returning id into pid;
      -- Clés calculées sur les valeurs du fichier : un commerce opposé reste reconnaissable à son téléphone ou son email.
      insert into private.prospect_keys (prospect_id, kind, value)
      select pid, k.kind, k.value from private.prospect_key_list(r->>'business_name', r->>'postal_code', r->>'city',
        r->>'phone', r->>'email', r->>'website', r->>'instagram') k
      on conflict do nothing;
      if p_dry_run then
        -- Contrôle complet sans rien garder : l'insertion est annulée par l'exception attrapée ci-dessous.
        raise exception 'dry_run_ok' using errcode = 'P0001';
      end if;
      insert into public.prospect_history (prospect_id, actor_user_id, action, details)
      values (pid, uid, 'import', jsonb_build_object('batch', batch, 'stage', v_stage));
      inserted := inserted + 1;
      results := results || jsonb_build_object('line', coalesce((r->>'line')::int, n), 'status', 'ok');
    exception
      when raise_exception then
        if sqlerrm = 'dry_run_ok' then
          results := results || jsonb_build_object('line', coalesce((r->>'line')::int, n), 'status', 'ok');
        else raise; end if;
      when check_violation or invalid_text_representation or datetime_field_overflow or invalid_datetime_format
        or numeric_value_out_of_range or string_data_right_truncation then
        results := results || jsonb_build_object('line', coalesce((r->>'line')::int, n), 'status', 'error', 'reason', 'invalid');
    end;
  end loop;
  return jsonb_build_object('inserted', inserted, 'batch', case when inserted > 0 then batch end, 'results', results);
end $$;


create or replace function public.sales_commissions(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare target uuid := coalesce(p_user, auth.uid());
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if target <> auth.uid() and not private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(row_to_json(x) order by x.paid_at desc) from (
    select p.id as prospect_id, p.business_name, p.source as channel, r.id as rule_id, r.label as rule_label,
           pa.paid_at,
           case when r.kind = 'fixe' then r.amount_cents
                else round(r.percent / 100 * r.base_cents * r.months)::int end as amount_cents
    from public.prospects p
    cross join lateral (select private.prospect_paid_at(p.id) as paid_at) pa
    join public.commission_rules r on r.validated_at is not null and r.archived_at is null
      and (r.channel is null or r.channel = p.source)
      and pa.paid_at::date >= r.valid_from and (r.valid_to is null or pa.paid_at::date <= r.valid_to)
    where p.assigned_to = target and not p.is_test
      and p.furthest_rank >= private.stage_rank('abonnement_payant') and pa.paid_at is not null) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------
-- Tableau de bord v2. Taux calculés sur les prospects contactés. Tests exclus sauf demande.
-- ---------------------------------------------------------------------------
drop function public.sales_dashboard(uuid);
create or replace function private.funnel(p_rows public.prospects[])
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'total', count(*),
    'contacted', count(*) filter (where p.furthest_rank >= private.stage_rank('contacte')),
    'replied', count(*) filter (where p.furthest_rank >= private.stage_rank('reponse_recue')),
    'interested', count(*) filter (where p.furthest_rank >= private.stage_rank('interesse')),
    'mockup_sent', count(*) filter (where p.furthest_rank >= private.stage_rank('demo_envoyee')),
    'demo_done', count(*) filter (where p.furthest_rank >= private.stage_rank('demo_realisee')),
    'trial', count(*) filter (where p.furthest_rank >= private.stage_rank('essai_active')),
    'first_stamp', count(*) filter (where p.furthest_rank >= private.stage_rank('premier_client')),
    'active_j7', count(*) filter (where p.furthest_rank >= private.stage_rank('actif')),
    'paid', count(*) filter (where p.furthest_rank >= private.stage_rank('abonnement_payant')),
    'lost', count(*) filter (where p.stage = 'perdu'),
    'opted_out', count(*) filter (where p.stage = 'ne_plus_contacter'))
  from unnest(p_rows) p;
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
    'platform_mrr_cents', case when is_adm then (select coalesce(round(sum(case b.plan when 'monthly' then 1990 else 19900 / 12.0 end)), 0)::int
      from public.establishments e join public.billing_subscriptions b on b.establishment_id = e.id
      where e.subscription_status = 'active' and not e.is_demo) end,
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

revoke all on function private.establishment_facts(uuid), private.measured_stage(uuid), private.funnel(public.prospects[])
  from public, anon, authenticated;
revoke execute on function public.sales_sync_linked(), public.admin_link_establishment(uuid, uuid),
  public.admin_unlinked_establishments(), public.sales_log_interaction(uuid, text, text, text, text),
  public.sales_dashboard(uuid, boolean) from public, anon;
grant execute on function public.sales_sync_linked(), public.admin_link_establishment(uuid, uuid),
  public.admin_unlinked_establishments(), public.sales_log_interaction(uuid, text, text, text, text),
  public.sales_dashboard(uuid, boolean) to authenticated;
