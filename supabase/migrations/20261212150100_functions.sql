-- Cumul8 : fonctions métier (seules portes d'écriture)
-- Codes d'erreur renvoyés dans le message : not_authenticated, forbidden,
-- not_found, invalid_input, rate_limited, establishment_inactive, cooldown,
-- reward_not_available, reward_already_used, already_reversed, program_locked,
-- invitation_invalid, card_not_found, code_invalid.
-- Exception : recover_card et staff_lookup (code manuel) renvoient
-- {"error":"code_invalid"} sans lever, pour que l'échec reste compté.

-- ---------------------------------------------------------------------------
-- Gérant : établissement et programme
-- ---------------------------------------------------------------------------
create or replace function public.create_establishment(
  p_name text, p_slug text, p_sector text, p_city text,
  p_eligible_purchase text, p_threshold int, p_reward_label text, p_conditions text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  est_id uuid;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.rate_limit_hit('create_est:' || uid, 5, 86400) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.establishments (slug, name, sector, city, created_by, poster_phrase)
  values (lower(trim(p_slug)), trim(p_name), coalesce(p_sector, 'cafe'), nullif(trim(p_city), ''), uid,
          left(format('Un tampon par %s. Après %s, %s offert.', trim(p_eligible_purchase), p_threshold, trim(p_reward_label)), 160))
  returning id into est_id;
  insert into public.memberships (establishment_id, user_id, role) values (est_id, uid, 'owner');
  insert into public.programs (establishment_id, version, eligible_purchase, threshold, reward_label, conditions)
  values (est_id, 1, trim(p_eligible_purchase), p_threshold, trim(p_reward_label), coalesce(trim(p_conditions), ''));
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (est_id, uid, 'establishment.create', jsonb_build_object('slug', lower(trim(p_slug))));
  return est_id;
exception
  when unique_violation then raise exception 'slug_taken' using errcode = 'P0001';
  when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- Démarre l'essai de 30 jours (une seule fois).
create or replace function public.activate_establishment(p_est uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  update public.establishments
     set status = 'active',
         trial_started_at = coalesce(trial_started_at, now()),
         trial_ends_at = coalesce(trial_ends_at, now() + interval '30 days')
   where id = p_est and status = 'draft';
  insert into public.audit_log (establishment_id, actor_user_id, action)
  values (p_est, auth.uid(), 'establishment.activate');
end $$;

create or replace function public.update_establishment(
  p_est uuid, p_name text, p_city text, p_brand_color text, p_accent_color text,
  p_poster_phrase text, p_scan_cooldown_seconds int
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  update public.establishments set
    name = trim(p_name), city = nullif(trim(p_city), ''),
    brand_color = p_brand_color, accent_color = p_accent_color,
    poster_phrase = nullif(trim(p_poster_phrase), ''),
    scan_cooldown_seconds = p_scan_cooldown_seconds
  where id = p_est;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'establishment.update', jsonb_build_object('cooldown', p_scan_cooldown_seconds));
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- Nouvelle version du programme. Seuil et cadeau verrouillés après le premier tampon
-- (la migration équitable des progressions n'est pas implémentée en V1).
create or replace function public.update_program(
  p_est uuid, p_eligible_purchase text, p_threshold int, p_reward_label text, p_conditions text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cur public.programs;
  new_id uuid;
  has_stamps boolean;
begin
  perform private.require_owner(p_est);
  select * into cur from public.programs where establishment_id = p_est and is_current for update;
  select exists (select 1 from public.loyalty_events where establishment_id = p_est) into has_stamps;
  if has_stamps and (cur.threshold <> p_threshold or cur.reward_label <> trim(p_reward_label)) then
    raise exception 'program_locked' using errcode = 'P0001';
  end if;
  update public.programs set is_current = false where id = cur.id;
  insert into public.programs (establishment_id, version, eligible_purchase, threshold, reward_label, conditions)
  values (p_est, cur.version + 1, trim(p_eligible_purchase), p_threshold, trim(p_reward_label), coalesce(trim(p_conditions), ''))
  returning id into new_id;
  -- Seuil et cadeau identiques (ou aucun tampon) : les cartes suivent la nouvelle version.
  update public.cards set program_id = new_id where establishment_id = p_est;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'program.update', jsonb_build_object('version', cur.version + 1, 'threshold', p_threshold));
  return new_id;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------------
-- Équipe : invitations à usage unique, révocation
-- ---------------------------------------------------------------------------
create or replace function public.create_invitation(p_est uuid, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare token text := private.random_token(32);
begin
  perform private.require_owner(p_est);
  if not private.rate_limit_hit('invite:' || p_est, 30, 86400) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.invitations (establishment_id, email, token_hash, expires_at, created_by)
  values (p_est, lower(trim(p_email)), private.hash_secret(token), now() + interval '7 days', auth.uid());
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'invitation.create', jsonb_build_object('email', lower(trim(p_email))));
  return token;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

create or replace function public.revoke_invitation(p_est uuid, p_invitation uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  update public.invitations set revoked_at = now()
   where id = p_invitation and establishment_id = p_est and accepted_at is null and revoked_at is null;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'invitation.revoke', jsonb_build_object('invitation', p_invitation));
end $$;

create or replace function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  inv public.invitations;
  user_email text;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.rate_limit_hit('accept_inv:' || uid, 10, 600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select lower(email) into user_email from auth.users where id = uid and email_confirmed_at is not null;
  select * into inv from public.invitations where token_hash = private.hash_secret(p_token) for update;
  if inv.id is null or inv.accepted_at is not null or inv.revoked_at is not null
     or inv.expires_at < now() or user_email is distinct from inv.email then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  update public.invitations set accepted_at = now(), accepted_by = uid where id = inv.id;
  insert into public.memberships (establishment_id, user_id, role)
  values (inv.establishment_id, uid, 'staff')
  on conflict (establishment_id, user_id) do update
    set revoked_at = null, revoked_by = null
    where public.memberships.role = 'staff';
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (inv.establishment_id, uid, 'invitation.accept', jsonb_build_object('invitation', inv.id));
  return inv.establishment_id;
end $$;

create or replace function public.revoke_member(p_est uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  if p_user = auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.memberships set revoked_at = now(), revoked_by = auth.uid()
   where establishment_id = p_est and user_id = p_user and role = 'staff' and revoked_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'member.revoke', jsonb_build_object('user', p_user));
end $$;

-- ---------------------------------------------------------------------------
-- Public : page établissement et carte client (sans compte)
-- ---------------------------------------------------------------------------
create or replace function private.establishment_public_json(e public.establishments)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'sector', e.sector, 'city', e.city,
    'brand_color', e.brand_color, 'accent_color', e.accent_color,
    'accepting', private.can_stamp(e),
    'program', (select jsonb_build_object('eligible_purchase', p.eligible_purchase, 'threshold', p.threshold,
                                          'reward_label', p.reward_label, 'conditions', p.conditions)
                from public.programs p where p.establishment_id = e.id and p.is_current));
$$;

create or replace function public.public_establishment(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.establishment_public_json(e) from public.establishments e
  where e.slug = lower(p_slug) and e.status = 'active';
$$;

-- Crée une carte. Ne donne jamais de tampon. Renvoie les secrets en clair une seule fois.
create or replace function public.create_card(p_slug text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  prog uuid;
  cid uuid;
  access text := private.random_token(32);
  recovery text := private.random_recovery_code();
begin
  select * into e from public.establishments where slug = lower(p_slug) and status = 'active';
  if e.id is null or not private.can_stamp(e) then
    raise exception 'establishment_inactive' using errcode = 'P0001';
  end if;
  if not private.rate_limit_hit('create_card:' || e.id, 120, 60) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select id into prog from public.programs where establishment_id = e.id and is_current;
  insert into public.cards (establishment_id, program_id) values (e.id, prog) returning id into cid;
  insert into public.card_secrets (card_id, establishment_id, kind, secret_hash) values
    (cid, e.id, 'access', private.hash_secret(access)),
    (cid, e.id, 'recovery', private.hash_secret(private.normalize_recovery_code(recovery)));
  return jsonb_build_object('access_secret', access, 'recovery_code', recovery, 'slug', e.slug);
end $$;

create or replace function private.card_by_access(p_access text)
returns public.cards language sql stable security definer set search_path = '' as $$
  select c.* from public.card_secrets s
  join public.cards c on c.id = s.card_id
  where s.secret_hash = private.hash_secret(p_access) and s.kind = 'access'
    and s.revoked_at is null and c.revoked_at is null;
$$;

create or replace function private.card_state_json(c public.cards)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'card_ref', upper(left(replace(c.id::text, '-', ''), 6)),
    'stamp_balance', c.stamp_balance,
    'threshold', p.threshold,
    'reward_label', p.reward_label,
    'eligible_purchase', p.eligible_purchase,
    'conditions', p.conditions,
    'last_stamp_at', c.last_stamp_at,
    'rewards_available', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'label', r.reward_label, 'earned_at', r.created_at) order by r.created_at)
      from public.rewards r where r.card_id = c.id and r.status = 'available'), '[]'::jsonb),
    'rewards_redeemed_count', (select count(*) from public.rewards r where r.card_id = c.id and r.status = 'redeemed'))
  from public.programs p where p.id = c.program_id;
$$;

-- Consultation de la carte. Avec p_new_scan, émet un nouvel identifiant de
-- présentation (QR) et révoque ceux de plus de 15 minutes.
create or replace function public.card_view(p_access_secret text, p_new_scan boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
  e public.establishments;
  scan text;
begin
  c := private.card_by_access(p_access_secret);
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  select * into e from public.establishments where id = c.establishment_id;
  if e.status = 'disabled' then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  if p_new_scan then
    if not private.rate_limit_hit('scan_issue:' || c.id, 120, 3600) then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
    update public.card_secrets set revoked_at = now()
     where card_id = c.id and kind = 'scan' and revoked_at is null and created_at < now() - interval '15 minutes';
    scan := 'C8:' || private.random_token(24);
    insert into public.card_secrets (card_id, establishment_id, kind, secret_hash)
    values (c.id, c.establishment_id, 'scan', private.hash_secret(scan));
  end if;
  return private.card_state_json(c)
      || jsonb_build_object('establishment', private.establishment_public_json(e), 'scan_token', scan);
end $$;

-- Code manuel éphémère (3 minutes) si la caméra du vendeur est indisponible.
create or replace function public.card_issue_short_code(p_access_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
  code text;
  tries int := 0;
begin
  c := private.card_by_access(p_access_secret);
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  if not private.rate_limit_hit('short_code:' || c.id, 10, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  update public.card_short_codes set expires_at = now()
   where card_id = c.id and expires_at > now();
  loop
    tries := tries + 1;
    code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
    exit when not exists (select 1 from public.card_short_codes
                          where establishment_id = c.establishment_id and code_hash = private.hash_secret(code)
                            and expires_at > now());
    if tries > 20 then raise exception 'rate_limited' using errcode = 'P0001'; end if;
  end loop;
  insert into public.card_short_codes (establishment_id, card_id, code_hash, expires_at)
  values (c.establishment_id, c.id, private.hash_secret(code), now() + interval '3 minutes');
  return jsonb_build_object('code', code, 'expires_in_seconds', 180);
end $$;

-- Récupération par code secret : révoque tous les anciens secrets et QR.
create or replace function public.recover_card(p_slug text, p_recovery_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  c public.cards;
  access text := private.random_token(32);
  recovery text := private.random_recovery_code();
begin
  select * into e from public.establishments where slug = lower(p_slug) and status <> 'disabled';
  if e.id is null then raise exception 'code_invalid' using errcode = 'P0001'; end if;
  if private.rate_limit_count('recover_fail:' || e.id, 600) >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select c2.* into c from public.card_secrets s join public.cards c2 on c2.id = s.card_id
   where s.secret_hash = private.hash_secret(private.normalize_recovery_code(p_recovery_code))
     and s.kind = 'recovery' and s.revoked_at is null and s.establishment_id = e.id
     and c2.revoked_at is null
   for update of c2;
  if c.id is null then
    -- Pas d'exception : elle annulerait le comptage de l'échec.
    perform private.rate_limit_hit('recover_fail:' || e.id, 1000000, 600);
    return jsonb_build_object('error', 'code_invalid');
  end if;
  update public.card_secrets set revoked_at = now() where card_id = c.id and revoked_at is null;
  update public.card_short_codes set expires_at = now() where card_id = c.id and expires_at > now();
  insert into public.card_secrets (card_id, establishment_id, kind, secret_hash) values
    (c.id, e.id, 'access', private.hash_secret(access)),
    (c.id, e.id, 'recovery', private.hash_secret(private.normalize_recovery_code(recovery)));
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (e.id, null, 'card.recover', jsonb_build_object('card', c.id));
  return jsonb_build_object('access_secret', access, 'recovery_code', recovery, 'slug', e.slug);
end $$;

-- ---------------------------------------------------------------------------
-- Comptoir : identification, tampon, cadeau (membres connectés uniquement)
-- ---------------------------------------------------------------------------
create or replace function private.staff_card_json(c public.cards, e public.establishments)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.card_state_json(c) || jsonb_build_object(
    'card_id', c.id,
    'can_stamp', private.can_stamp(e),
    'cooldown_remaining_seconds',
      greatest(0, ceil(extract(epoch from (c.last_stamp_at + make_interval(secs => e.scan_cooldown_seconds) - now()))))::int);
$$;

create or replace function public.staff_lookup(p_est uuid, p_scan_token text default null, p_short_code text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
  e public.establishments;
  sc public.card_short_codes;
begin
  perform private.require_member(p_est);
  select * into e from public.establishments where id = p_est;
  if p_scan_token is not null then
    select c2.* into c from public.card_secrets s join public.cards c2 on c2.id = s.card_id
     where s.secret_hash = private.hash_secret(trim(p_scan_token)) and s.kind = 'scan'
       and s.revoked_at is null and s.created_at > now() - interval '12 hours'
       and s.establishment_id = p_est and c2.revoked_at is null;
  elsif p_short_code is not null then
    if private.rate_limit_count('short_fail:' || p_est || ':' || auth.uid(), 600) >= 5 then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
    select * into sc from public.card_short_codes
     where establishment_id = p_est and code_hash = private.hash_secret(trim(p_short_code))
       and expires_at > now()
     for update;
    if sc.id is null then
      -- Pas d'exception : elle annulerait le comptage de l'échec.
      perform private.rate_limit_hit('short_fail:' || p_est || ':' || auth.uid(), 1000000, 600);
      return jsonb_build_object('error', 'code_invalid');
    end if;
    select * into c from public.cards where id = sc.card_id and revoked_at is null;
  end if;
  -- Même réponse pour une carte inconnue ou d'un autre établissement.
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  return private.staff_card_json(c, e);
end $$;

create or replace function public.staff_add_stamp(
  p_est uuid, p_card_id uuid, p_idempotency_key uuid,
  p_cooldown_override boolean default false, p_reason text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  role text;
  e public.establishments;
  c public.cards;
  prog public.programs;
  ev_id bigint;
  existing public.loyalty_events;
  earned uuid;
  t timestamptz;
  in_cooldown boolean;
begin
  role := private.require_member(p_est);
  select * into e from public.establishments where id = p_est;
  -- Verrou sur la carte : sérialise les scans concurrents.
  select * into c from public.cards where id = p_card_id and establishment_id = p_est and revoked_at is null for update;
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;

  -- Rejeu idempotent (double clic, nouvelle tentative après coupure réseau).
  select * into existing from public.loyalty_events
   where establishment_id = p_est and idempotency_key = p_idempotency_key;
  if existing.id is not null then
    if existing.kind <> 'stamp' or existing.card_id <> p_card_id then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
    return private.staff_card_json(c, e) || jsonb_build_object(
      'replayed', true, 'event_id', existing.id,
      'reward_earned', exists (select 1 from public.rewards where earned_event_id = existing.id));
  end if;

  if not private.can_stamp(e) then raise exception 'establishment_inactive' using errcode = 'P0001'; end if;

  -- Horloge réelle (et non début de transaction) : la carte vient d'être verrouillée.
  t := clock_timestamp();
  in_cooldown := c.last_stamp_at is not null and c.last_stamp_at + make_interval(secs => e.scan_cooldown_seconds) > t;
  if in_cooldown then
    if not p_cooldown_override then
      raise exception 'cooldown' using errcode = 'P0001';
    end if;
    if role <> 'owner' or coalesce(trim(p_reason), '') = '' then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  end if;

  select * into prog from public.programs where id = c.program_id;
  insert into public.loyalty_events (establishment_id, card_id, program_id, kind, delta, actor_user_id,
                                     idempotency_key, reason, cooldown_override)
  values (p_est, c.id, c.program_id, 'stamp', 1, auth.uid(), p_idempotency_key,
          case when in_cooldown then trim(p_reason) end, in_cooldown)
  returning id into ev_id;

  c.stamp_balance := c.stamp_balance + 1;
  if c.stamp_balance >= prog.threshold then
    insert into public.rewards (establishment_id, card_id, program_id, reward_label, earned_event_id)
    values (p_est, c.id, prog.id, prog.reward_label, ev_id) returning id into earned;
    c.stamp_balance := c.stamp_balance - prog.threshold; -- le surplus est conservé
  end if;
  c.last_stamp_at := t;
  update public.cards set stamp_balance = c.stamp_balance, last_stamp_at = c.last_stamp_at where id = c.id;

  if in_cooldown then
    insert into public.audit_log (establishment_id, actor_user_id, action, details)
    values (p_est, auth.uid(), 'stamp.cooldown_override', jsonb_build_object('event', ev_id, 'reason', trim(p_reason)));
  end if;

  return private.staff_card_json(c, e) || jsonb_build_object(
    'replayed', false, 'event_id', ev_id, 'reward_earned', earned is not null);
end $$;

create or replace function public.staff_redeem_reward(p_est uuid, p_reward_id uuid, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  r public.rewards;
  c public.cards;
  ev_id bigint;
  existing public.loyalty_events;
begin
  perform private.require_member(p_est);
  select * into e from public.establishments where id = p_est;
  select * into r from public.rewards where id = p_reward_id and establishment_id = p_est;
  if r.id is null then raise exception 'reward_not_available' using errcode = 'P0001'; end if;
  -- Même ordre de verrouillage que le tampon (carte puis cadeau) pour éviter les interblocages.
  select * into c from public.cards where id = r.card_id for update;
  select * into r from public.rewards where id = p_reward_id for update;

  select * into existing from public.loyalty_events
   where establishment_id = p_est and idempotency_key = p_idempotency_key;
  if existing.id is not null then
    if existing.kind = 'reward_redeemed' and r.redeem_event_id = existing.id then
      return private.staff_card_json(c, e) || jsonb_build_object('replayed', true, 'redeemed_reward_id', r.id);
    end if;
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if r.status <> 'available' then raise exception 'reward_not_available' using errcode = 'P0001'; end if;

  insert into public.loyalty_events (establishment_id, card_id, program_id, kind, delta, actor_user_id, idempotency_key)
  values (p_est, r.card_id, r.program_id, 'reward_redeemed', 0, auth.uid(), p_idempotency_key)
  returning id into ev_id;
  update public.rewards set status = 'redeemed', redeemed_at = now(), redeemed_by = auth.uid(), redeem_event_id = ev_id
   where id = r.id;
  return private.staff_card_json(c, e) || jsonb_build_object('replayed', false, 'redeemed_reward_id', r.id);
end $$;

-- Annulation motivée d'un tampon par le gérant : écriture compensatoire.
-- Si le solde du cycle est à 0, le dernier cadeau encore disponible est annulé ;
-- si tous les cadeaux concernés ont déjà été utilisés, l'annulation est refusée.
create or replace function public.owner_reverse_stamp(p_est uuid, p_event_id bigint, p_reason text, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  ev public.loyalty_events;
  c public.cards;
  prog public.programs;
  rev_id bigint;
  r_id uuid;
begin
  perform private.require_owner(p_est);
  if coalesce(trim(p_reason), '') = '' then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into e from public.establishments where id = p_est;
  select * into ev from public.loyalty_events where id = p_event_id and establishment_id = p_est;
  if ev.id is null or ev.kind <> 'stamp' then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into c from public.cards where id = ev.card_id for update;

  if exists (select 1 from public.loyalty_events where establishment_id = p_est and idempotency_key = p_idempotency_key) then
    if exists (select 1 from public.loyalty_events where establishment_id = p_est and idempotency_key = p_idempotency_key
               and reverses_event_id = p_event_id) then
      return private.staff_card_json(c, e) || jsonb_build_object('replayed', true);
    end if;
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.loyalty_events where reverses_event_id = p_event_id) then
    raise exception 'already_reversed' using errcode = 'P0001';
  end if;

  select * into prog from public.programs where id = c.program_id;
  insert into public.loyalty_events (establishment_id, card_id, program_id, kind, delta, actor_user_id,
                                     idempotency_key, reverses_event_id, reason)
  values (p_est, c.id, c.program_id, 'stamp_reversal', -1, auth.uid(), p_idempotency_key, p_event_id, trim(p_reason))
  returning id into rev_id;

  if c.stamp_balance > 0 then
    c.stamp_balance := c.stamp_balance - 1;
  else
    select id into r_id from public.rewards
     where card_id = c.id and status = 'available' order by created_at desc limit 1 for update;
    if r_id is null then raise exception 'reward_already_used' using errcode = 'P0001'; end if;
    update public.rewards set status = 'cancelled', cancelled_at = now(), cancel_event_id = rev_id where id = r_id;
    c.stamp_balance := prog.threshold - 1;
  end if;
  update public.cards set stamp_balance = c.stamp_balance where id = c.id;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'stamp.reverse',
          jsonb_build_object('event', p_event_id, 'reversal', rev_id, 'reason', trim(p_reason), 'cancelled_reward', r_id));
  return private.staff_card_json(c, e) || jsonb_build_object('replayed', false, 'cancelled_reward_id', r_id);
end $$;

-- ---------------------------------------------------------------------------
-- Droits d'exécution : refus par défaut, puis ouverture ciblée.
-- ---------------------------------------------------------------------------
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.member_role(uuid), private.is_member(uuid), private.is_owner(uuid) to authenticated;

grant execute on function public.public_establishment(text), public.create_card(text),
  public.card_view(text, boolean), public.card_issue_short_code(text), public.recover_card(text, text)
  to anon, authenticated;

grant execute on function
  public.create_establishment(text, text, text, text, text, int, text, text),
  public.activate_establishment(uuid),
  public.update_establishment(uuid, text, text, text, text, text, int),
  public.update_program(uuid, text, int, text, text),
  public.create_invitation(uuid, text),
  public.revoke_invitation(uuid, uuid),
  public.accept_invitation(text),
  public.revoke_member(uuid, uuid),
  public.staff_lookup(uuid, text, text),
  public.staff_add_stamp(uuid, uuid, uuid, boolean, text),
  public.staff_redeem_reward(uuid, uuid, uuid),
  public.owner_reverse_stamp(uuid, bigint, text, uuid)
  to authenticated;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
