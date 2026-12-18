-- CRM de prospection (Cumul8 Sales) : pipeline en 13 étapes, fiche prospect complète, import CSV avec
-- détection des doublons, journal d'interactions, relances, tableau de bord, conversion par canal,
-- règles de commission paramétrables (aucune règle n'est créée ici : elles dépendent du contrat validé).

-- ---------------------------------------------------------------------------
-- Étapes et canaux
-- ---------------------------------------------------------------------------
-- Rang dans l'entonnoir. « perdu » et « ne_plus_contacter » n'ont pas de rang (null) : on garde le plus loin atteint.
create or replace function private.stage_rank(p_stage text)
returns smallint language sql immutable set search_path = '' as $$
  select case p_stage
    when 'a_qualifier' then 0 when 'a_contacter' then 1 when 'contacte' then 2 when 'reponse_recue' then 3
    when 'demo_demandee' then 4 when 'demo_envoyee' then 5 when 'rendez_vous' then 6 when 'essai_active' then 7
    when 'premier_client' then 8 when 'actif' then 9 when 'abonnement_payant' then 10 end::smallint;
$$;

alter table public.prospects drop constraint if exists prospects_stage_check;
alter table public.prospects drop constraint if exists prospects_source_check;
update public.prospects set stage = case stage
  when 'demo' then 'demo_envoyee' when 'pilote' then 'essai_active' when 'payant_verifie' then 'abonnement_payant' else stage end;
alter table public.prospects alter column stage set default 'a_qualifier';
alter table public.prospects add constraint prospects_stage_check check (stage in (
  'a_qualifier', 'a_contacter', 'contacte', 'reponse_recue', 'demo_demandee', 'demo_envoyee', 'rendez_vous',
  'essai_active', 'premier_client', 'actif', 'abonnement_payant', 'perdu', 'ne_plus_contacter'));
-- « source » devient le canal d'acquisition (les anciennes valeurs restent valides).
alter table public.prospects add constraint prospects_source_check check (source in (
  'instagram_organique', 'tiktok_organique', 'dm_instagram', 'cold_email', 'terrain', 'commercial_independant',
  'partenaire', 'seo', 'site', 'recommandation', 'autre'));

alter table public.prospects
  add column district text check (char_length(district) <= 80),
  add column address text check (char_length(address) <= 200),
  add column postal_code text check (postal_code ~ '^[0-9]{5}$'),
  add column latitude numeric(9, 6) check (latitude between -90 and 90),
  add column longitude numeric(9, 6) check (longitude between -180 and 180),
  add column website text check (char_length(website) <= 300 and website ~* '^https?://'),
  add column instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  add column phone text check (char_length(phone) <= 30 and phone ~ '^[0-9+ .()-]+$'),
  add column email text check (char_length(email) <= 160 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add column data_source text check (char_length(data_source) <= 120),
  add column source_url text check (char_length(source_url) <= 500 and source_url ~* '^https?://'),
  add column verified_on date,
  add column potential text check (potential in ('A', 'B', 'C')),
  add column potential_reason text check (char_length(potential_reason) <= 300),
  add column route text check (char_length(route) <= 60),
  add column objections text check (char_length(objections) <= 1000),
  add column demo_url text check (char_length(demo_url) <= 500 and demo_url ~* '^https://'),
  add column last_interaction_at timestamptz,
  add column opposed_at timestamptz,
  add column furthest_rank smallint not null default 0,
  add column import_batch uuid;

update public.prospects set furthest_rank = coalesce(private.stage_rank(stage), 0),
  opposed_at = case when do_not_contact then updated_at end,
  stage = case when do_not_contact then 'ne_plus_contacter' else stage end;

create index prospects_filters_idx on public.prospects (assigned_to, sector, district);
create index prospects_route_idx on public.prospects (route);

-- ---------------------------------------------------------------------------
-- Clés de dédoublonnage (schéma privé, jamais exposé). Elles sont conservées même après une opposition,
-- uniquement pour ne pas réimporter ni recontacter un commerce qui a refusé.
-- ---------------------------------------------------------------------------
create or replace function private.norm_text(t text)
returns text language sql immutable set search_path = '' as $$
  select nullif(regexp_replace(translate(lower(coalesce(t, '')),
    'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ', 'aaaaaaceeeeiiiinooooouuuuyyoa'), '[^a-z0-9]+', '', 'g'), '');
$$;

create or replace function private.norm_phone(t text)
returns text language sql immutable set search_path = '' as $$
  select case
    when d is null or length(d) < 9 then null
    when d like '0033%' then '0' || substr(d, 5)
    when d like '33%' and length(d) = 11 then '0' || substr(d, 3)
    else d end
  from (select nullif(regexp_replace(coalesce(t, ''), '[^0-9]', '', 'g'), '') d) x;
$$;

-- Domaine du site (sans www). Les réseaux sociaux et plateformes partagées ne servent pas de clé.
create or replace function private.web_domain(t text)
returns text language sql immutable set search_path = '' as $$
  select case when h is null or h ~ '(^|\.)(instagram\.com|facebook\.com|tiktok\.com|google\.[a-z.]+|goo\.gl|linktr\.ee|ubereats\.com|deliveroo\.fr|just-eat\.fr|justeat\.fr|planity\.com|treatwell\.fr|pagesjaunes\.fr|tripadvisor\.[a-z.]+|thefork\.[a-z.]+|lafourchette\.com|wa\.me|snapchat\.com|youtube\.com)$'
    then null else h end
  from (select nullif(regexp_replace(regexp_replace(lower(trim(coalesce(t, ''))), '^[a-z]+://(www\.)?', ''), '[/?#:].*$', ''), '') h) x;
$$;

create or replace function private.prospect_key_list(
  p_name text, p_postal text, p_city text, p_phone text, p_email text, p_website text, p_instagram text)
returns table (kind text, value text) language sql immutable set search_path = '' as $$
  select k, v from (values
    ('name', private.norm_text(p_name) || '|' || coalesce(nullif(trim(coalesce(p_postal, '')), ''), private.norm_text(p_city), '')),
    ('phone', private.norm_phone(p_phone)),
    ('email', nullif(lower(trim(coalesce(p_email, ''))), '')),
    ('web', private.web_domain(p_website)),
    ('ig', nullif(lower(trim(both '@' from trim(coalesce(p_instagram, '')))), ''))
  ) t(k, v)
  where v is not null and v <> '' and not (k = 'name' and v like '|%');
$$;

create table private.prospect_keys (
  prospect_id uuid not null references public.prospects(id) on delete cascade,
  kind text not null,
  value text not null,
  primary key (prospect_id, kind, value)
);
create index prospect_keys_lookup_idx on private.prospect_keys (kind, value);

-- Les clés s'accumulent (jamais retirées à la mise à jour) : effacer un téléphone ne permet pas de réimporter le commerce.
create or replace function private.prospect_keys_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.prospect_keys (prospect_id, kind, value)
  select new.id, k.kind, k.value
  from private.prospect_key_list(new.business_name, new.postal_code, new.city, new.phone, new.email, new.website, new.instagram) k
  on conflict do nothing;
  return null;
end $$;
create trigger prospects_keys_sync after insert or update on public.prospects
  for each row execute function private.prospect_keys_sync();
insert into private.prospect_keys (prospect_id, kind, value)
select p.id, k.kind, k.value from public.prospects p,
  lateral private.prospect_key_list(p.business_name, p.postal_code, p.city, p.phone, p.email, p.website, p.instagram) k
on conflict do nothing;

-- Premier prospect existant (le plus ancien) qui partage une clé avec les valeurs données.
create or replace function private.prospect_duplicate(
  p_name text, p_postal text, p_city text, p_phone text, p_email text, p_website text, p_instagram text, p_exclude uuid)
returns table (id uuid, assigned_to uuid, opposed boolean, kind text) language sql stable security definer set search_path = '' as $$
  select p.id, p.assigned_to, (p.opposed_at is not null or p.do_not_contact), k.kind
  from private.prospect_key_list(p_name, p_postal, p_city, p_phone, p_email, p_website, p_instagram) k
  join private.prospect_keys pk on pk.kind = k.kind and pk.value = k.value
  join public.prospects p on p.id = pk.prospect_id
  where p_exclude is null or p.id <> p_exclude
  order by (p.opposed_at is not null) desc, p.created_at
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Enregistrement d'un prospect (création ou mise à jour). p_data : clés = colonnes de la table.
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
    furthest_rank = greatest(furthest_rank, coalesce(v_rank, 0)),
    attribution_locked_at = coalesce(attribution_locked_at, case when v_rank >= 7 then now() end),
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
    or numeric_value_out_of_range then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------------
-- Journal d'interactions (appel, email, DM, visite...) : immuable, dans prospect_history.
-- ---------------------------------------------------------------------------
create or replace function public.sales_log_interaction(p_prospect uuid, p_kind text, p_summary text, p_stage text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cur public.prospects;
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind not in ('appel', 'email', 'dm', 'visite', 'rendez_vous', 'reponse', 'autre')
     or char_length(coalesce(p_summary, '')) > 1000 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  select * into cur from public.prospects where id = p_prospect for update;
  if cur.id is null or (cur.assigned_to is distinct from uid and not private.is_admin()) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  -- Un commerce opposé ne se recontacte pas : seule une réponse entrante peut être notée.
  if cur.opposed_at is not null and p_kind <> 'reponse' then raise exception 'prospect_opposed' using errcode = 'P0001'; end if;
  insert into public.prospect_history (prospect_id, actor_user_id, action, details)
  values (p_prospect, uid, 'interaction', jsonb_build_object('kind', p_kind, 'summary', nullif(trim(coalesce(p_summary, '')), '')));
  update public.prospects set last_interaction_at = now(), updated_at = now() where id = p_prospect;
  if coalesce(p_stage, '') <> '' and p_stage <> cur.stage then
    if p_stage in ('abonnement_payant', 'ne_plus_contacter') or private.stage_rank(p_stage) is null and p_stage <> 'perdu' then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
    update public.prospects set stage = p_stage,
      furthest_rank = greatest(furthest_rank, coalesce(private.stage_rank(p_stage), 0)),
      attribution_locked_at = coalesce(attribution_locked_at, case when private.stage_rank(p_stage) >= 7 then now() end)
    where id = p_prospect;
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (p_prospect, uid, 'stage', jsonb_build_object('from', cur.stage, 'to', p_stage));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Tâches de relance
-- ---------------------------------------------------------------------------
create table public.prospect_tasks (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.prospects(id) on delete cascade,
  assigned_to uuid not null references auth.users(id),
  kind text not null default 'relance' check (kind in ('relance', 'appel', 'email', 'dm', 'visite', 'rendez_vous', 'autre')),
  title text not null check (char_length(title) between 1 and 200),
  due_on date not null,
  done_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index prospect_tasks_due_idx on public.prospect_tasks (assigned_to, done_at, due_on);
alter table public.prospect_tasks enable row level security;
revoke all on public.prospect_tasks from anon, authenticated;
grant select on public.prospect_tasks to authenticated;
create policy prospect_tasks_read on public.prospect_tasks for select to authenticated
  using ((assigned_to = (select auth.uid()) and private.is_sales()) or private.is_admin());

create or replace function public.sales_add_task(p_prospect uuid, p_kind text, p_title text, p_due_on date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cur public.prospects;
  tid uuid;
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into cur from public.prospects where id = p_prospect;
  if cur.id is null or (cur.assigned_to is distinct from auth.uid() and not private.is_admin()) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if cur.opposed_at is not null then raise exception 'prospect_opposed' using errcode = 'P0001'; end if;
  if p_due_on is null then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  insert into public.prospect_tasks (prospect_id, assigned_to, kind, title, due_on, created_by)
  values (p_prospect, coalesce(cur.assigned_to, auth.uid()), p_kind, trim(p_title), p_due_on, auth.uid())
  returning id into tid;
  return tid;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

create or replace function public.sales_set_task_done(p_task uuid, p_done boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.prospect_tasks set done_at = case when p_done then coalesce(done_at, now()) end
  where id = p_task and (assigned_to = auth.uid() or private.is_admin());
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end $$;

-- ---------------------------------------------------------------------------
-- Import CSV. Les lignes arrivent déjà lues et contrôlées par l'application ; la base revérifie
-- (contraintes) et détecte les doublons (base entière + lignes précédentes du fichier).
-- Retour : { inserted, results: [{ line, status: ok|duplicate|error, reason?, owner?: me|other }] }
-- ---------------------------------------------------------------------------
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
        furthest_rank, attribution_locked_at, assigned_to, created_by, import_batch)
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
        coalesce(private.stage_rank(v_stage), 0), case when private.stage_rank(v_stage) >= 7 then now() end,
        uid, uid, batch)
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

-- ---------------------------------------------------------------------------
-- Commissions : règles paramétrables, inactives tant qu'Admin ne les a pas validées (contrat signé).
-- Déclencheur unique : « abonnement_payant » (aucune commission sur une démo ou un essai gratuit).
-- ---------------------------------------------------------------------------
create table public.commission_rules (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(label) between 2 and 120),
  channel text check (channel in ('instagram_organique', 'tiktok_organique', 'dm_instagram', 'cold_email', 'terrain',
    'commercial_independant', 'partenaire', 'seo', 'site', 'recommandation', 'autre')), -- null = tous canaux
  kind text not null check (kind in ('fixe', 'pourcentage')),
  amount_cents integer check (amount_cents between 0 and 1000000),
  percent numeric(5, 2) check (percent between 0 and 100),
  base_cents integer check (base_cents between 0 and 1000000), -- montant HT sur lequel s'applique le pourcentage
  months smallint not null default 1 check (months between 1 and 36),
  contract_ref text check (char_length(contract_ref) <= 200),
  valid_from date not null default current_date,
  valid_to date,
  validated_at timestamptz,
  validated_by uuid references auth.users(id),
  archived_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check ((kind = 'fixe' and amount_cents is not null) or (kind = 'pourcentage' and percent is not null and base_cents is not null)),
  check (valid_to is null or valid_to >= valid_from)
);
alter table public.commission_rules enable row level security;
revoke all on public.commission_rules from anon, authenticated;
grant select on public.commission_rules to authenticated;
create policy commission_rules_read on public.commission_rules for select to authenticated
  using (private.is_admin() or (private.is_sales() and validated_at is not null and archived_at is null));

create or replace function public.admin_save_commission_rule(p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  perform private.require_admin();
  if p_id is not null then
    -- Une règle validée ne se modifie plus : on l'archive et on en crée une nouvelle.
    if exists (select 1 from public.commission_rules where id = p_id and validated_at is not null) then
      raise exception 'rule_validated' using errcode = 'P0001';
    end if;
    delete from public.commission_rules where id = p_id;
  end if;
  insert into public.commission_rules (id, label, channel, kind, amount_cents, percent, base_cents, months, contract_ref,
    valid_from, valid_to, created_by)
  values (coalesce(p_id, gen_random_uuid()), trim(p_data->>'label'), nullif(p_data->>'channel', ''), p_data->>'kind',
    nullif(p_data->>'amount_cents', '')::int, nullif(p_data->>'percent', '')::numeric, nullif(p_data->>'base_cents', '')::int,
    coalesce(nullif(p_data->>'months', '')::smallint, 1), nullif(trim(p_data->>'contract_ref'), ''),
    coalesce(nullif(p_data->>'valid_from', '')::date, current_date), nullif(p_data->>'valid_to', '')::date, auth.uid())
  returning id into rid;
  insert into public.audit_log (actor_user_id, action, details) values (auth.uid(), 'admin.commission_rule_save', jsonb_build_object('rule', rid));
  return rid;
exception
  when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format
    or numeric_value_out_of_range then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

create or replace function public.admin_set_commission_rule_state(p_id uuid, p_state text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_state = 'validate' then
    update public.commission_rules set validated_at = now(), validated_by = auth.uid()
    where id = p_id and validated_at is null and archived_at is null;
  elsif p_state = 'archive' then
    update public.commission_rules set archived_at = now() where id = p_id and archived_at is null;
  else
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.audit_log (actor_user_id, action, details)
  values (auth.uid(), 'admin.commission_rule_' || p_state, jsonb_build_object('rule', p_id));
end $$;

-- Date à laquelle le prospect est passé en « abonnement_payant » (première fois).
create or replace function private.prospect_paid_at(p_id uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select min(h.created_at) from public.prospect_history h
  where h.prospect_id = p_id and ((h.action = 'stage' and h.details->>'to' = 'abonnement_payant')
     or (h.action in ('create', 'import') and h.details->>'stage' = 'abonnement_payant'));
$$;

-- Commissions estimées : prospects « abonnement payant » × règles validées applicables à cette date et ce canal.
-- Estimation indicative : le versement suit le contrat, pas cet écran.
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
    where p.assigned_to = target and p.furthest_rank >= 10 and pa.paid_at is not null) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------
-- Tableau de bord : par étape, entonnoir par canal, relances, activité. Admin : p_user null = tous, avec détail par commercial.
-- ---------------------------------------------------------------------------
create or replace function public.sales_dashboard(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  is_adm boolean := private.is_admin();
  scope uuid;
begin
  if not (private.is_sales() or is_adm) then raise exception 'forbidden' using errcode = '42501'; end if;
  if is_adm then scope := p_user; else scope := auth.uid(); end if;
  return jsonb_build_object(
    'by_stage', coalesce((select jsonb_object_agg(stage, n) from (
      select stage, count(*) n from public.prospects where scope is null or assigned_to = scope group by stage) s), '{}'::jsonb),
    'by_channel', coalesce((select jsonb_agg(row_to_json(c) order by c.total desc) from (
      select source as channel, count(*) total,
        count(*) filter (where furthest_rank >= 2) contacted,
        count(*) filter (where furthest_rank >= 3) replied,
        count(*) filter (where furthest_rank >= 5) demo_sent,
        count(*) filter (where furthest_rank >= 7) trial,
        count(*) filter (where furthest_rank >= 10) paid,
        count(*) filter (where stage = 'perdu') lost,
        count(*) filter (where stage = 'ne_plus_contacter') opted_out
      from public.prospects where scope is null or assigned_to = scope group by source) c), '[]'::jsonb),
    'by_sales', case when is_adm and scope is null then coalesce((select jsonb_agg(row_to_json(s) order by s.total desc) from (
      select p.assigned_to as user_id, (select u.email from auth.users u where u.id = p.assigned_to) as email,
        count(*) total, count(*) filter (where furthest_rank >= 2) contacted,
        count(*) filter (where furthest_rank >= 5) demo_sent, count(*) filter (where furthest_rank >= 7) trial,
        count(*) filter (where furthest_rank >= 10) paid,
        (select count(*) from public.prospect_tasks t where t.assigned_to = p.assigned_to and t.done_at is null and t.due_on < current_date) overdue
      from public.prospects p group by p.assigned_to) s), '[]'::jsonb) end,
    'tasks_overdue', (select count(*) from public.prospect_tasks t where t.done_at is null and t.due_on < current_date
      and (scope is null or t.assigned_to = scope)),
    'tasks_today', (select count(*) from public.prospect_tasks t where t.done_at is null and t.due_on = current_date
      and (scope is null or t.assigned_to = scope)),
    'interactions_7d', (select count(*) from public.prospect_history h join public.prospects p on p.id = h.prospect_id
      where h.action = 'interaction' and h.created_at > now() - interval '7 days' and (scope is null or p.assigned_to = scope)),
    'by_potential', coalesce((select jsonb_object_agg(coalesce(potential, '-'), n) from (
      select potential, count(*) n from public.prospects where (scope is null or assigned_to = scope)
        and stage not in ('perdu', 'ne_plus_contacter') group by potential) s), '{}'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------------
drop function public.sales_upsert_prospect(uuid, text, text, text, text, text, text, boolean, text, text, text, date);

revoke all on function private.stage_rank(text), private.norm_text(text), private.norm_phone(text), private.web_domain(text),
  private.prospect_key_list(text, text, text, text, text, text, text),
  private.prospect_duplicate(text, text, text, text, text, text, text, uuid), private.prospect_paid_at(uuid),
  private.prospect_keys_sync() from public, anon, authenticated;
revoke all on private.prospect_keys from public, anon, authenticated;

revoke execute on function public.sales_save_prospect(uuid, jsonb), public.sales_log_interaction(uuid, text, text, text),
  public.sales_add_task(uuid, text, text, date), public.sales_set_task_done(uuid, boolean),
  public.sales_import_prospects(jsonb, boolean), public.admin_save_commission_rule(uuid, jsonb),
  public.admin_set_commission_rule_state(uuid, text), public.sales_commissions(uuid), public.sales_dashboard(uuid)
  from public, anon;
grant execute on function public.sales_save_prospect(uuid, jsonb), public.sales_log_interaction(uuid, text, text, text),
  public.sales_add_task(uuid, text, text, date), public.sales_set_task_done(uuid, boolean),
  public.sales_import_prospects(jsonb, boolean), public.admin_save_commission_rule(uuid, jsonb),
  public.admin_set_commission_rule_state(uuid, text), public.sales_commissions(uuid), public.sales_dashboard(uuid)
  to authenticated;
