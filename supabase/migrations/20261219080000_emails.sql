-- Emails transactionnels (19/12/2026) :
-- 1. demandes de démo/aperçu : champs structurés (Instagram ou site, ville, accord logo, type) ;
-- 2. attribution d'une demande : recopie de ces champs dans la fiche CRM, statut « Maquette demandée » pour un aperçu,
--    rattachement au prospect existant s'il est déjà dans le CRM (pas de doublon) ;
-- 3. rappels de fin d'essai au gérant (J-7, J-1, J0), un seul envoi par type et par commerce.

alter table public.demo_requests
  add column kind text not null default 'demo' check (kind in ('demo', 'apercu')),
  add column city text check (char_length(city) <= 80),
  add column link text check (char_length(link) <= 200),
  add column logo_ok boolean not null default false;

create or replace function public.submit_demo_request_v2(
  p_business text, p_name text, p_contact text, p_sector text, p_message text,
  p_kind text, p_city text, p_link text, p_logo_ok boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  if not private.rate_limit_hit('demo_request', 50, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.demo_requests (business_name, contact_name, contact, sector, message, kind, city, link, logo_ok)
  values (trim(p_business), trim(p_name), trim(p_contact), nullif(trim(p_sector), ''), nullif(trim(p_message), ''),
    case when p_kind = 'apercu' then 'apercu' else 'demo' end, nullif(trim(p_city), ''), nullif(trim(p_link), ''), coalesce(p_logo_ok, false))
  returning id into rid;
  return rid;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;
revoke all on function public.submit_demo_request_v2(text, text, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.submit_demo_request_v2(text, text, text, text, text, text, text, text, boolean) to anon, authenticated;

-- Instagram (« @compte », « instagram.com/compte ») ou site (« moncommerce.fr », « https://… ») depuis le champ libre.
create or replace function private.link_instagram(p text)
returns text language sql immutable set search_path = '' as $$
  select case
    when v ~* '^(https?://)?(www\.)?instagram\.com/' then nullif(substring(v from '(?i)instagram\.com/([A-Za-z0-9._]{1,30})'), '')
    when v ~ '^@[A-Za-z0-9._]{1,30}$' then substr(v, 2)
    when v ~ '^[A-Za-z0-9._]{1,30}$' and v !~ '\.[a-z]{2,}$' then v
  end
  from (select trim(coalesce(p, '')) v) x;
$$;

create or replace function private.link_website(p text)
returns text language sql immutable set search_path = '' as $$
  select case
    when v = '' or v ~* 'instagram\.com' or v ~ '^@' then null
    when v ~* '^https?://[^\s]+\.[a-z]{2,}' then left(v, 300)
    when v ~* '^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(/\S*)?$' then left('https://' || v, 300)
  end
  from (select trim(coalesce(p, '')) v) x;
$$;

create or replace function public.admin_assign_demo_request(p_request uuid, p_sales uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  d public.demo_requests;
  pid uuid;
  ig text;
  web text;
  mail text;
  v_phone text;
  stg text;
  note text;
  dup record;
begin
  perform private.require_admin();
  if not exists (select 1 from public.platform_roles where user_id = p_sales and role = 'sales' and revoked_at is null) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  select * into d from public.demo_requests where id = p_request for update;
  if d.id is null or d.status <> 'new' then raise exception 'not_found' using errcode = 'P0001'; end if;
  ig := private.link_instagram(d.link);
  web := private.link_website(d.link);
  mail := case when d.contact ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(d.contact) <= 160 then lower(d.contact) end;
  v_phone := case when mail is null and d.contact ~ '^[0-9+ .()-]+$' and char_length(d.contact) <= 30 then d.contact end;
  stg := case when d.kind = 'apercu' then 'demo_demandee' else 'a_contacter' end;
  note := concat_ws(E'\n',
    case when d.kind = 'apercu' then 'Demande du site : aperçu gratuit de la carte' else 'Demande du site : démo en visio' end,
    case when d.kind = 'apercu' then case when d.logo_ok then 'Logo : utilisation autorisée pour l’aperçu' else 'Logo : non autorisé, aperçu sans logo' end end,
    case when d.link is not null and ig is null and web is null then 'Lien donné : ' || d.link end,
    d.message);

  -- Le nom ne sert de clé qu'avec la ville (deux « Le Fournil » de villes différentes ne sont pas le même commerce).
  select * into dup from private.prospect_duplicate(case when d.city is not null then d.business_name end, null, d.city, v_phone, mail, web, ig, null);
  if dup.id is not null then
    -- Déjà dans le CRM : on complète la fiche existante, sans changer son commercial ni faire reculer son statut.
    pid := dup.id;
    update public.prospects set
      demo_request_id = coalesce(demo_request_id, d.id),
      instagram = coalesce(instagram, ig), website = coalesce(website, web), email = coalesce(email, mail),
      phone = coalesce(phone, v_phone), city = coalesce(city, d.city), contact_name = coalesce(contact_name, nullif(d.contact_name, 'Non précisé')),
      stage = case when not dup.opposed and coalesce(private.stage_rank(stage), -1) < private.stage_rank(stg) then stg else stage end,
      furthest_rank = greatest(furthest_rank, case when dup.opposed then 0 else coalesce(private.stage_rank(stg), 0) end),
      notes = left(concat_ws(E'\n\n', notes, note), 2000),
      last_interaction_at = now(), updated_at = now()
    where id = pid;
    update public.demo_requests set status = 'assigned', assigned_to = coalesce(dup.assigned_to, p_sales) where id = d.id;
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (pid, auth.uid(), 'demo_request', jsonb_build_object('demo_request', d.id, 'kind', d.kind, 'duplicate', dup.kind));
    return pid;
  end if;

  insert into public.prospects (business_name, sector, contact_name, contact, source, stage, furthest_rank, assigned_to, created_by,
    demo_request_id, instagram, website, email, phone, city, notes, data_source, last_interaction_at)
  values (d.business_name, d.sector, nullif(d.contact_name, 'Non précisé'), d.contact, 'site', stg, coalesce(private.stage_rank(stg), 0), p_sales, auth.uid(),
    d.id, ig, web, mail, v_phone, d.city, left(note, 2000), 'Formulaire getcumul8.com', d.created_at)
  returning id into pid;
  update public.demo_requests set status = 'assigned', assigned_to = p_sales where id = d.id;
  insert into public.prospect_history (prospect_id, actor_user_id, action, details)
  values (pid, auth.uid(), 'assign', jsonb_build_object('to', p_sales, 'demo_request', d.id, 'kind', d.kind));
  return pid;
end $$;
revoke all on function public.admin_assign_demo_request(uuid, uuid) from public, anon;
grant execute on function public.admin_assign_demo_request(uuid, uuid) to authenticated;

-- Admin : la liste des demandes montre le type, la ville, le lien et l'accord logo.
create or replace function public.admin_list_demo_requests()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc) from (
    select id, business_name, contact_name, contact, sector, status, created_at, kind, city, link, logo_ok, message
    from public.demo_requests) d), '[]'::jsonb);
end $$;
revoke all on function public.admin_list_demo_requests() from public, anon;
grant execute on function public.admin_list_demo_requests() to authenticated;

-- ---------------------------------------------------------------------------
-- Rappels de fin d'essai
-- ---------------------------------------------------------------------------
create table private.trial_emails (
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  kind text not null check (kind in ('j7', 'j1', 'j0')),
  sent_at timestamptz not null default now(),
  primary key (establishment_id, kind)
);

-- Commerces dont un rappel est dû aujourd'hui (dates à l'heure de Paris). J0 rattrapé jusqu'à 3 jours après la fin,
-- pour un envoi manqué (tâche planifiée en panne). Ni commerce de démo, ni abonné, ni désactivé.
create or replace function public.service_trial_emails_due()
returns table (establishment_id uuid, name text, owner_email text, owner_name text, trial_ends_at timestamptz, kind text)
language sql stable security definer set search_path = '' as $$
  with base as (
    select e.id, e.name, e.trial_ends_at,
      ((e.trial_ends_at at time zone 'Europe/Paris')::date - (now() at time zone 'Europe/Paris')::date) as days_left
    from public.establishments e
    where e.status = 'active' and not e.is_demo and e.trial_ends_at is not null and e.subscription_status <> 'active'
  ), due as (
    select b.*, case when b.days_left = 7 then 'j7' when b.days_left = 1 then 'j1' when b.days_left between -3 and 0 then 'j0' end as kind
    from base b
  )
  select d.id, d.name, u.email::text, p.display_name, d.trial_ends_at, d.kind
  from due d
  join public.memberships m on m.establishment_id = d.id and m.role = 'owner' and m.revoked_at is null
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where d.kind is not null and u.email is not null
    and not exists (select 1 from private.trial_emails t where t.establishment_id = d.id and t.kind = d.kind)
    -- Un commerce dont l'essai se termine dans moins de 7 jours au moment de l'activation ne reçoit pas un J-7 en retard.
    and not (d.kind = 'j7' and exists (select 1 from private.trial_emails t where t.establishment_id = d.id));
$$;

-- Réserve l'envoi avant d'appeler le service d'email : renvoie false si un autre passage l'a déjà fait.
create or replace function public.service_trial_email_claim(p_est uuid, p_kind text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into private.trial_emails (establishment_id, kind) values (p_est, p_kind) on conflict do nothing;
  get diagnostics n = row_count;
  return n = 1;
end $$;

-- En cas d'échec d'envoi : on libère pour réessayer au prochain passage.
create or replace function public.service_trial_email_release(p_est uuid, p_kind text)
returns void language sql security definer set search_path = '' as $$
  delete from private.trial_emails where establishment_id = p_est and kind = p_kind;
$$;

revoke all on function public.service_trial_emails_due(), public.service_trial_email_claim(uuid, text),
  public.service_trial_email_release(uuid, text) from public, anon, authenticated;
grant execute on function public.service_trial_emails_due(), public.service_trial_email_claim(uuid, text),
  public.service_trial_email_release(uuid, text) to service_role;
