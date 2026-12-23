-- Prospection (Cumul8 Sales) : base enrichie de commerces (Sirene, BODACC, réseaux publics), 13 statuts simples,
-- session rapide, opposition persistante. Purement additif : la fiche CRM (public.prospects) reste la référence,
-- « prospect_leads » la complète (une ligne par prospect). Aucune table ni fonction commerçant n'est touchée.

create or replace function private.lead_stage(p_status text)
returns text language sql immutable set search_path = '' as $$
  select case p_status
    when 'nouveau' then 'a_qualifier' when 'a_rechercher' then 'a_qualifier' when 'a_contacter' then 'a_contacter'
    when 'dm_envoye' then 'contacte' when 'email_envoye' then 'contacte' when 'a_relancer' then 'contacte'
    when 'a_repondu' then 'reponse_recue' when 'interesse' then 'interesse'
    when 'essai_gratuit' then 'essai_active' when 'carte_creee' then 'essai_active'
    when 'client_payant' then 'abonnement_payant' when 'non_interesse' then 'perdu'
    when 'ne_plus_contacter' then 'ne_plus_contacter' end;
$$;

-- Statut de prospection déduit de l'étape du CRM quand celle-ci change depuis un autre écran.
create or replace function private.lead_status(p_stage text, p_channel text)
returns text language sql immutable set search_path = '' as $$
  select case p_stage
    when 'a_qualifier' then 'nouveau' when 'a_contacter' then 'a_contacter'
    when 'contacte' then case p_channel when 'cold_email' then 'email_envoye' when 'dm_instagram' then 'dm_envoye' else 'a_relancer' end
    when 'reponse_recue' then 'a_repondu'
    when 'interesse' then 'interesse' when 'demo_demandee' then 'interesse' when 'demo_envoyee' then 'interesse' when 'demo_realisee' then 'interesse'
    when 'essai_active' then 'essai_gratuit' when 'premier_client' then 'carte_creee' when 'actif' then 'carte_creee'
    when 'abonnement_payant' then 'client_payant' when 'perdu' then 'non_interesse' else 'ne_plus_contacter' end;
$$;

create table public.prospect_leads (
  prospect_id uuid primary key references public.prospects(id) on delete cascade,
  status text not null default 'nouveau' check (private.lead_stage(status) is not null),
  siren text check (siren ~ '^[0-9]{9}$'),
  siret text check (siret ~ '^[0-9]{14}$'),
  legal_name text check (char_length(legal_name) <= 200),
  trade_sign text check (char_length(trade_sign) <= 200),
  naf text check (char_length(naf) <= 10),
  activity text check (activity ~ '^[a-z_]{2,40}$'),
  event_type text check (event_type in ('ouverture', 'reprise')),
  event_on date,
  event_source text check (char_length(event_source) <= 160),
  registry_url text check (char_length(registry_url) <= 500 and registry_url ~* '^https://'),
  -- Une immatriculation ne prouve pas une ouverture au public : la preuve se note à part.
  opening_verified boolean not null default false,
  opening_on date,
  opening_proof text check (char_length(opening_proof) <= 500 and opening_proof ~* '^https://'),
  opening_note text check (char_length(opening_note) <= 300),
  facebook text check (char_length(facebook) <= 300 and facebook ~* '^https://([a-z0-9-]+\.)*facebook\.com/'),
  tiktok text check (char_length(tiktok) <= 300 and tiktok ~* '^https://([a-z0-9-]+\.)*tiktok\.com/'),
  instagram_confidence text check (instagram_confidence in ('confirme', 'probable', 'introuvable')),
  instagram_evidence text check (char_length(instagram_evidence) <= 400),
  instagram_checked_on date,
  independent boolean,
  -- Opposition au registre (RNE) à l'usage commercial des données : les messages sont bloqués tant qu'Admin ne débloque pas.
  rne_opposition boolean,
  rne_unlocked_at timestamptz,
  rne_unlocked_by uuid references auth.users(id),
  excluded_reason text check (char_length(excluded_reason) <= 200),
  error_note text check (char_length(error_note) <= 500),
  messages jsonb not null default '{}'::jsonb check (jsonb_typeof(messages) = 'object' and pg_column_size(messages) < 20000),
  last_contact_at timestamptz,
  last_contact_kind text,
  contact_count smallint not null default 0,
  updated_at timestamptz not null default now()
);
create unique index prospect_leads_siret_idx on public.prospect_leads (siret) where siret is not null;
create index prospect_leads_siren_idx on public.prospect_leads (siren);
alter table public.prospect_leads enable row level security;
revoke all on public.prospect_leads from anon, authenticated;
grant select on public.prospect_leads to authenticated;
create policy prospect_leads_read on public.prospect_leads for select to authenticated
  using (private.is_admin() or (private.is_sales() and exists (
    select 1 from public.prospects p where p.id = prospect_id and p.assigned_to = (select auth.uid()))));

insert into public.prospect_leads (prospect_id, status, last_contact_at, contact_count)
select id, private.lead_status(stage, source), case when furthest_rank >= 2 then last_interaction_at end, case when furthest_rank >= 2 then 1 else 0 end
from public.prospects;

create or replace function private.prospect_lead_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.prospect_leads (prospect_id, status) values (new.id, private.lead_status(new.stage, new.source)) on conflict do nothing;
    return null;
  end if;
  update public.prospect_leads l set status = private.lead_status(new.stage, new.source), updated_at = now()
  where l.prospect_id = new.id and new.stage is distinct from old.stage and private.lead_stage(l.status) is distinct from new.stage;
  -- Opposition : on efface les coordonnées et messages, on garde les clés de dédoublonnage.
  if new.opposed_at is not null and old.opposed_at is null then
    update public.prospect_leads set facebook = null, tiktok = null, instagram_evidence = null, instagram_confidence = null,
      messages = '{}'::jsonb, updated_at = now() where prospect_id = new.id;
  end if;
  return null;
end $$;
create trigger prospects_lead_sync after insert or update on public.prospects
  for each row execute function private.prospect_lead_sync();

-- Contacts sortants comptés à partir du journal, quel que soit l'écran utilisé.
create or replace function private.prospect_contact_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.action = 'interaction' and new.details->>'kind' in ('dm', 'email', 'appel', 'visite') then
    update public.prospect_leads set last_contact_at = now(), last_contact_kind = new.details->>'kind',
      contact_count = contact_count + 1 where prospect_id = new.prospect_id;
  end if;
  return null;
end $$;
create trigger prospect_history_contact after insert on public.prospect_history
  for each row execute function private.prospect_contact_count();

-- Prospect modifiable par l'appelant (verrouillé), sinon erreur.
create or replace function private.own_prospect(p_id uuid)
returns public.prospects language plpgsql security definer set search_path = '' as $$
declare cur public.prospects;
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into cur from public.prospects where id = p_id for update;
  if cur.id is null or (cur.assigned_to is distinct from auth.uid() and not private.is_admin()) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return cur;
end $$;

-- Champs de prospect_leads modifiables à la main ou par import (clé absente = inchangée).
create or replace function private.lead_apply(p_id uuid, d jsonb)
returns void language sql security definer set search_path = '' as $$
  update public.prospect_leads set
    siren = case when d ? 'siren' then nullif(d->>'siren', '') else siren end,
    siret = case when d ? 'siret' then nullif(d->>'siret', '') else siret end,
    legal_name = case when d ? 'legal_name' then nullif(trim(d->>'legal_name'), '') else legal_name end,
    trade_sign = case when d ? 'trade_sign' then nullif(trim(d->>'trade_sign'), '') else trade_sign end,
    naf = case when d ? 'naf' then nullif(d->>'naf', '') else naf end,
    activity = case when d ? 'activity' then nullif(d->>'activity', '') else activity end,
    event_type = case when d ? 'event_type' then nullif(d->>'event_type', '') else event_type end,
    event_on = case when d ? 'event_on' then nullif(d->>'event_on', '')::date else event_on end,
    event_source = case when d ? 'event_source' then nullif(d->>'event_source', '') else event_source end,
    registry_url = case when d ? 'registry_url' then nullif(d->>'registry_url', '') else registry_url end,
    opening_verified = case when d ? 'opening_verified' then coalesce((d->>'opening_verified')::boolean, false) else opening_verified end,
    opening_on = case when d ? 'opening_on' then nullif(d->>'opening_on', '')::date else opening_on end,
    opening_proof = case when d ? 'opening_proof' then nullif(d->>'opening_proof', '') else opening_proof end,
    opening_note = case when d ? 'opening_note' then nullif(trim(d->>'opening_note'), '') else opening_note end,
    facebook = case when d ? 'facebook' then nullif(d->>'facebook', '') else facebook end,
    tiktok = case when d ? 'tiktok' then nullif(d->>'tiktok', '') else tiktok end,
    instagram_confidence = case when d ? 'instagram_confidence' then nullif(d->>'instagram_confidence', '') else instagram_confidence end,
    instagram_evidence = case when d ? 'instagram_evidence' then nullif(trim(d->>'instagram_evidence'), '') else instagram_evidence end,
    instagram_checked_on = case when d ? 'instagram_checked_on' then nullif(d->>'instagram_checked_on', '')::date else instagram_checked_on end,
    independent = case when d ? 'independent' then nullif(d->>'independent', '')::boolean else independent end,
    rne_opposition = case when d ? 'rne_opposition' then nullif(d->>'rne_opposition', '')::boolean else rne_opposition end,
    excluded_reason = case when d ? 'excluded_reason' then nullif(trim(d->>'excluded_reason'), '') else excluded_reason end,
    updated_at = now()
  where prospect_id = p_id;
$$;

-- Modification partielle d'une fiche (seules les clés fournies changent). Réutilise sales_save_prospect (droits, doublons, historique).
create or replace function public.sales_lead_patch(p_prospect uuid, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cur public.prospects := private.own_prospect(p_prospect);
  d jsonb := p_data - 'siren' - 'siret' - 'rne_opposition' - 'stage' - 'do_not_contact' - 'establishment_id' - 'event_source' - 'registry_url';
begin
  if cur.opposed_at is not null then raise exception 'prospect_opposed' using errcode = 'P0001'; end if;
  perform public.sales_save_prospect(p_prospect, (to_jsonb(cur) || d) - 'establishment_id');
  perform private.lead_apply(p_prospect, d);
  insert into public.prospect_history (prospect_id, actor_user_id, action, details)
  values (p_prospect, auth.uid(), 'edit', jsonb_build_object('fields', (select coalesce(string_agg(k, ', '), '') from jsonb_object_keys(d) k)));
exception
  when check_violation or invalid_text_representation or datetime_field_overflow or invalid_datetime_format
    then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- Changement de statut. p_kind : dm, email, appel, visite, reponse ou autre (note au journal) ; '' = statut seul.
-- Un contact sortant est refusé s'il y en a eu un il y a moins de 3 jours, sauf confirmation (p_force).
create or replace function public.sales_lead_status(
  p_prospect uuid, p_status text, p_kind text, p_note text, p_variant text, p_follow_on date, p_force boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cur public.prospects := private.own_prospect(p_prospect);
  lead public.prospect_leads;
  target text := private.lead_stage(p_status);
  outbound boolean := coalesce(p_kind, '') in ('dm', 'email', 'appel', 'visite');
begin
  if target is null then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into lead from public.prospect_leads where prospect_id = p_prospect for update;
  if p_status = 'ne_plus_contacter' then
    if coalesce(trim(p_note), '') <> '' and cur.opposed_at is null then
      insert into public.prospect_history (prospect_id, actor_user_id, action, details)
      values (p_prospect, auth.uid(), 'interaction', jsonb_build_object('kind', 'reponse', 'summary', left(trim(p_note), 1000)));
    end if;
    perform public.sales_save_prospect(p_prospect, (to_jsonb(cur) || '{"do_not_contact": true}'::jsonb) - 'establishment_id');
    return;
  end if;
  if cur.opposed_at is not null then raise exception 'prospect_opposed' using errcode = 'P0001'; end if;
  if p_status = 'client_payant' and not private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if outbound then
    if p_kind in ('dm', 'email') and lead.rne_opposition and lead.rne_unlocked_at is null then
      raise exception 'rne_locked' using errcode = 'P0001';
    end if;
    if lead.last_contact_at > now() - interval '3 days' and not coalesce(p_force, false) then
      raise exception 'recently_contacted' using errcode = 'P0001';
    end if;
  end if;
  -- Le statut est posé avant l'étape : le déclencheur voit qu'ils concordent et n'y touche pas.
  update public.prospect_leads set status = p_status, updated_at = now() where prospect_id = p_prospect;
  if coalesce(p_kind, '') <> '' then
    perform public.sales_log_interaction(p_prospect, p_kind, coalesce(p_note, ''), '', coalesce(p_variant, ''));
  end if;
  -- Une étape plus fine du CRM (maquette envoyée, premier tampon…) qui correspond déjà au statut n'est pas ramenée en arrière.
  if cur.stage <> target and (p_kind in ('dm', 'email') or private.lead_status(cur.stage, cur.source) <> p_status) then
    update public.prospects set stage = target, updated_at = now(),
      source = case when furthest_rank < private.stage_rank('contacte') then
        case p_kind when 'dm' then 'dm_instagram' when 'email' then 'cold_email' when 'visite' then 'terrain' else source end else source end,
      lost_reason = case when target = 'perdu' then coalesce(lost_reason, 'pas_interesse') end,
      furthest_rank = greatest(furthest_rank, coalesce(private.stage_rank(target), 0)),
      attribution_locked_at = coalesce(attribution_locked_at, case when private.stage_rank(target) >= private.stage_rank('essai_active') then now() end)
    where id = p_prospect;
  end if;
  if lead.status is distinct from p_status then
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (p_prospect, auth.uid(), 'status', jsonb_build_object('from', lead.status, 'to', p_status));
  end if;
  -- Une réponse, un refus ou une nouvelle date remplacent les relances automatiques encore ouvertes.
  if p_kind = 'reponse' or p_follow_on is not null or p_status in ('non_interesse', 'client_payant') then
    update public.prospect_tasks set done_at = now() where prospect_id = p_prospect and done_at is null and kind = 'relance';
  end if;
  if p_follow_on is not null then
    perform public.sales_add_task(p_prospect, 'relance', 'Relancer', p_follow_on);
  end if;
end $$;

-- Note libre, erreur signalée, message personnalisé, exclusion, déblocage RNE.
create or replace function public.sales_lead_note(p_prospect uuid, p_type text, p_text text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cur public.prospects := private.own_prospect(p_prospect);
  t text := nullif(trim(coalesce(p_text, '')), '');
begin
  if char_length(coalesce(t, '')) > 3000 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if p_type = 'note' then
    if t is null then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  elsif p_type = 'erreur' then
    update public.prospect_leads set error_note = left(t, 500), updated_at = now() where prospect_id = p_prospect;
  elsif p_type = 'message' then
    if cur.opposed_at is not null then raise exception 'prospect_opposed' using errcode = 'P0001'; end if;
    if p_key !~ '^[a-z0-9_]{2,40}$' then raise exception 'invalid_input' using errcode = 'P0001'; end if;
    update public.prospect_leads set messages = case when t is null then messages - p_key else messages || jsonb_build_object(p_key, t) end,
      updated_at = now() where prospect_id = p_prospect;
    return; -- brouillon : pas d'entrée d'historique
  elsif p_type = 'exclure' then
    update public.prospect_leads set excluded_reason = left(t, 200), updated_at = now() where prospect_id = p_prospect;
  elsif p_type = 'debloquer_rne' then
    perform private.require_admin();
    if t is null then raise exception 'invalid_input' using errcode = 'P0001'; end if;
    update public.prospect_leads set rne_unlocked_at = now(), rne_unlocked_by = auth.uid(), updated_at = now() where prospect_id = p_prospect;
  else
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  insert into public.prospect_history (prospect_id, actor_user_id, action, details)
  values (p_prospect, auth.uid(), p_type, jsonb_build_object('text', coalesce(t, '')));
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- Import enrichi (recherche de nouveaux commerces, fichier préparé, ancienne base). Jamais d'écrasement :
-- un commerce déjà connu garde statut, notes, historique et opposition ; seuls ses champs vides sont complétés
-- (et un contact ou un refus passé est repris sur une fiche jamais sollicitée).
-- Retour : { inserted, completed, results: [{ line, name, status: new|known|opposed|error, id?, reason?, owner? }] }
create or replace function public.sales_leads_import(p_rows jsonb, p_dry_run boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  r jsonb;
  n bigint;
  dup record;
  pid uuid;
  cur public.prospects;
  lead public.prospect_leads;
  fill jsonb;
  st text;
  was_contacted boolean;
  item jsonb;
  results jsonb := '[]'::jsonb;
  inserted int := 0;
  completed int := 0;
begin
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 1000 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  for r, n in select e, o from jsonb_array_elements(p_rows) with ordinality as x(e, o) loop
    item := jsonb_build_object('line', n, 'name', r->>'business_name');
    begin
      st := coalesce(nullif(r->>'status', ''), 'nouveau');
      was_contacted := coalesce(private.stage_rank(private.lead_stage(st)), 2) >= 2;
      select p.id, p.assigned_to, p.opposed_at is not null as opposed, k.kind into dup
        from private.prospect_keys k join public.prospects p on p.id = k.prospect_id
        where k.kind = 'siret' and k.value = nullif(r->>'siret', '') limit 1;
      if dup.id is null then
        select * into dup from private.prospect_duplicate(r->>'business_name', r->>'postal_code', r->>'city',
          r->>'phone', r->>'email', r->>'website', r->>'instagram', null);
      end if;
      if dup.id is not null then
        item := item || jsonb_build_object('status', case when dup.opposed then 'opposed' else 'known' end, 'reason', dup.kind,
          'owner', case when dup.assigned_to = uid then 'me' else 'other' end);
        if dup.assigned_to = uid or private.is_admin() then
          item := item || jsonb_build_object('id', dup.id);
          if not dup.opposed then
            select * into cur from public.prospects where id = dup.id for update;
            select * into lead from public.prospect_leads where prospect_id = dup.id;
            -- Ne garde que les champs fournis, non vides, et vides aujourd'hui sur la fiche.
            select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into fill from jsonb_each(r) e
              where coalesce(e.value #>> '{}', '') <> ''
                and (to_jsonb(cur) || (to_jsonb(lead) - 'updated_at')) ? e.key
                and e.key not in ('status', 'stage', 'do_not_contact', 'is_test', 'opening_verified', 'id', 'prospect_id', 'notes', 'source', 'messages')
                and coalesce((to_jsonb(cur) || to_jsonb(lead)) ->> e.key, '') = '';
            if fill <> '{}'::jsonb and not (fill ? 'siret' and exists (select 1 from public.prospect_leads x where x.siret = fill->>'siret')) then
              perform public.sales_save_prospect(dup.id, (to_jsonb(cur) || fill) - 'establishment_id');
              perform private.lead_apply(dup.id, fill);
              completed := completed + 1;
              item := item || jsonb_build_object('completed', (select string_agg(k, ', ') from jsonb_object_keys(fill) k));
            end if;
            -- Ancienne base : un refus ou un contact passé est repris si la fiche n'a encore jamais été sollicitée.
            if st = 'ne_plus_contacter' then
              select * into cur from public.prospects where id = dup.id;
              perform public.sales_save_prospect(dup.id, (to_jsonb(cur) || '{"do_not_contact": true}'::jsonb) - 'establishment_id');
              item := item || jsonb_build_object('updated', st);
            elsif was_contacted and st <> 'client_payant' and lead.contact_count = 0 and private.stage_rank(cur.stage) < 2 then
              perform public.sales_lead_status(dup.id, st, '', '', '', null, false);
              update public.prospect_leads set last_contact_at = nullif(r->>'last_contact_on', '')::date, contact_count = 1 where prospect_id = dup.id;
              item := item || jsonb_build_object('updated', st);
            end if;
          end if;
        end if;
        if nullif(r->>'siret', '') is not null then
          insert into private.prospect_keys (prospect_id, kind, value) values (dup.id, 'siret', r->>'siret') on conflict do nothing;
        end if;
        results := results || item;
      else
        if private.lead_stage(st) is null or st = 'client_payant' and not private.is_admin() then raise exception 'invalid_input' using errcode = 'P0001'; end if;
        pid := public.sales_save_prospect(null, r || jsonb_build_object('stage', private.lead_stage(st),
          'do_not_contact', st = 'ne_plus_contacter', 'source', coalesce(nullif(r->>'source', ''), 'autre')));
        perform private.lead_apply(pid, case when st = 'ne_plus_contacter' then r - 'facebook' - 'tiktok' - 'instagram_evidence' - 'instagram_confidence' else r end);
        update public.prospect_leads set status = st where prospect_id = pid;
        if was_contacted then
          update public.prospect_leads set last_contact_at = nullif(r->>'last_contact_on', '')::date, contact_count = 1 where prospect_id = pid;
          update public.prospects set last_interaction_at = nullif(r->>'last_contact_on', '')::date where id = pid;
        end if;
        if nullif(r->>'siret', '') is not null then
          insert into private.prospect_keys (prospect_id, kind, value) values (pid, 'siret', r->>'siret') on conflict do nothing;
        end if;
        inserted := inserted + 1;
        results := results || (item || jsonb_build_object('status', 'new', 'id', pid));
      end if;
    exception when raise_exception or integrity_constraint_violation or data_exception then
      results := results || (item || jsonb_build_object('status', 'error', 'reason', case when sqlerrm in ('invalid_input', 'prospect_duplicate') then sqlerrm else 'invalid_input' end));
    end;
  end loop;
  if p_dry_run then
    -- Tout est annulé : le compte rendu voyage dans l'exception, reprise par la fonction appelante.
    raise exception 'dry_run' using errcode = 'P0002', detail = jsonb_build_object('inserted', inserted, 'completed', completed, 'results', results)::text;
  end if;
  return jsonb_build_object('inserted', inserted, 'completed', completed, 'results', results);
end $$;

-- Aperçu d'un import, sans rien écrire.
create or replace function public.sales_leads_check(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d text;
begin
  return public.sales_leads_import(p_rows, true);
exception when no_data_found then
  get stacked diagnostics d = pg_exception_detail;
  return d::jsonb;
end $$;

do $$
declare fn text;
begin
  foreach fn in array array['sales_lead_patch(uuid, jsonb)', 'sales_lead_status(uuid, text, text, text, text, date, boolean)',
    'sales_lead_note(uuid, text, text, text)', 'sales_leads_import(jsonb, boolean)', 'sales_leads_check(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;

revoke all on function private.lead_stage(text), private.lead_status(text, text), private.prospect_lead_sync(),
  private.prospect_contact_count(), private.own_prospect(uuid), private.lead_apply(uuid, jsonb) from public, anon, authenticated;
