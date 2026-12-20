-- Cumul8 : mode comptoir (tablette partagée, un code par employé).
--
-- Principe :
-- - Le gérant crée des « codes employés » (prénom + code à 4 chiffres), sans compte ni email.
-- - Il relie une tablette au commerce avec un code d'appairage à usage unique (10 minutes).
--   La tablette reçoit un jeton d'appareil (cookie httpOnly) : elle n'a AUCUN accès à l'espace gérant.
-- - À la tablette, l'employé tape son code ; chaque tampon et chaque cadeau remis lui est attribué.
-- - 5 codes faux en 10 minutes bloquent la tablette 10 minutes.
-- - Le registre reste immuable : l'attribution est rangée à côté (counter_actions).
--   Dans le registre, l'auteur est le gérant qui a relié la tablette.
-- - Pas de dérogation au délai entre deux tampons depuis la tablette (réservée au gérant connecté).
-- Les comptes employés existants (invitation par email) ne changent pas.

-- ---------------------------------------------------------------------------
-- Tables (RLS active, aucune politique : accès par fonctions uniquement)
-- ---------------------------------------------------------------------------
create table public.counter_staff (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 40),
  pin_hash text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index counter_staff_pin_unique on public.counter_staff (establishment_id, pin_hash) where revoked_at is null;

create table public.counter_devices (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 40),
  token_hash text not null unique,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz
);

create table public.counter_pairings (
  code_hash text primary key,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 40),
  created_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table public.counter_actions (
  event_id bigint primary key references public.loyalty_events(id),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  staff_id uuid not null references public.counter_staff(id),
  device_id uuid not null references public.counter_devices(id),
  created_at timestamptz not null default now()
);
create index counter_actions_staff on public.counter_actions (staff_id, created_at);

alter table public.counter_staff enable row level security;
alter table public.counter_devices enable row level security;
alter table public.counter_pairings enable row level security;
alter table public.counter_actions enable row level security;
revoke all on public.counter_staff, public.counter_devices, public.counter_pairings, public.counter_actions from anon, authenticated;

create or replace function private.counter_pin_hash(p_est uuid, p_pin text)
returns text language sql immutable set search_path = '' as $$
  select private.hash_secret('counter-pin:' || p_est || ':' || p_pin);
$$;

-- ---------------------------------------------------------------------------
-- Cœur commun du comptoir : identification, tampon, cadeau.
-- Les fonctions staff_* (membre connecté) et counter_* (tablette) l'appellent avec leur auteur.
-- ---------------------------------------------------------------------------
create or replace function private.lookup_core(e public.establishments, p_scan_token text, p_short_code text, p_rl_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
  sc public.card_short_codes;
begin
  if p_scan_token is not null then
    select c2.* into c from public.card_secrets s join public.cards c2 on c2.id = s.card_id
     where s.secret_hash = private.hash_secret(trim(p_scan_token))
       and ((s.kind = 'scan' and s.created_at > now() - interval '12 hours') or s.kind = 'wallet')
       and s.revoked_at is null
       and s.establishment_id = e.id and c2.revoked_at is null;
  elsif p_short_code is not null then
    if private.rate_limit_count('short_fail:' || e.id || ':' || p_rl_key, 600) >= 5 then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
    select * into sc from public.card_short_codes
     where establishment_id = e.id and code_hash = private.hash_secret(trim(p_short_code))
       and expires_at > now()
     for update;
    if sc.id is null then
      -- Pas d'exception : elle annulerait le comptage de l'échec.
      perform private.rate_limit_hit('short_fail:' || e.id || ':' || p_rl_key, 1000000, 600);
      return jsonb_build_object('error', 'code_invalid');
    end if;
    select * into c from public.cards where id = sc.card_id and revoked_at is null;
  end if;
  -- Même réponse pour une carte inconnue ou d'un autre établissement.
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  return private.staff_card_json(c, e);
end $$;

create or replace function private.stamp_core(
  p_est uuid, p_card_id uuid, p_idempotency_key uuid, p_actor uuid, p_is_owner boolean,
  p_cooldown_override boolean, p_reason text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  c public.cards;
  prog public.programs;
  ev_id bigint;
  existing public.loyalty_events;
  earned uuid;
  t timestamptz;
  in_cooldown boolean;
begin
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
    if not p_is_owner or coalesce(trim(p_reason), '') = '' then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  end if;

  select * into prog from public.programs where id = c.program_id;
  insert into public.loyalty_events (establishment_id, card_id, program_id, kind, delta, actor_user_id,
                                     idempotency_key, reason, cooldown_override)
  values (p_est, c.id, c.program_id, 'stamp', 1, p_actor, p_idempotency_key,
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
    values (p_est, p_actor, 'stamp.cooldown_override', jsonb_build_object('event', ev_id, 'reason', trim(p_reason)));
  end if;

  return private.staff_card_json(c, e) || jsonb_build_object(
    'replayed', false, 'event_id', ev_id, 'reward_earned', earned is not null);
end $$;

create or replace function private.redeem_core(p_est uuid, p_reward_id uuid, p_idempotency_key uuid, p_actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  r public.rewards;
  c public.cards;
  ev_id bigint;
  existing public.loyalty_events;
begin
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
      return private.staff_card_json(c, e) || jsonb_build_object('replayed', true, 'redeemed_reward_id', r.id, 'event_id', existing.id);
    end if;
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if r.status <> 'available' then raise exception 'reward_not_available' using errcode = 'P0001'; end if;

  insert into public.loyalty_events (establishment_id, card_id, program_id, kind, delta, actor_user_id, idempotency_key)
  values (p_est, r.card_id, r.program_id, 'reward_redeemed', 0, p_actor, p_idempotency_key)
  returning id into ev_id;
  update public.rewards set status = 'redeemed', redeemed_at = now(), redeemed_by = p_actor, redeem_event_id = ev_id
   where id = r.id;
  return private.staff_card_json(c, e) || jsonb_build_object('replayed', false, 'redeemed_reward_id', r.id, 'event_id', ev_id);
end $$;

-- Fonctions des membres connectés : même comportement qu'avant, via le cœur commun.
create or replace function public.staff_lookup(p_est uuid, p_scan_token text default null, p_short_code text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.establishments;
begin
  perform private.require_member(p_est);
  select * into e from public.establishments where id = p_est;
  return private.lookup_core(e, p_scan_token, p_short_code, auth.uid()::text);
end $$;

create or replace function public.staff_add_stamp(
  p_est uuid, p_card_id uuid, p_idempotency_key uuid,
  p_cooldown_override boolean default false, p_reason text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare role text;
begin
  role := private.require_member(p_est);
  return private.stamp_core(p_est, p_card_id, p_idempotency_key, auth.uid(), role = 'owner', p_cooldown_override, p_reason);
end $$;

create or replace function public.staff_redeem_reward(p_est uuid, p_reward_id uuid, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_est);
  return private.redeem_core(p_est, p_reward_id, p_idempotency_key, auth.uid()) - 'event_id';
end $$;

-- ---------------------------------------------------------------------------
-- Gestion par le gérant
-- ---------------------------------------------------------------------------
create or replace function public.owner_counter_state(p_est uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  return jsonb_build_object(
    'staff', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label, 'created_at', s.created_at,
               'stamps_30d', (select count(*) from public.counter_actions a join public.loyalty_events le on le.id = a.event_id
                              where a.staff_id = s.id and le.kind = 'stamp' and a.created_at > now() - interval '30 days'),
               'rewards_30d', (select count(*) from public.counter_actions a join public.loyalty_events le on le.id = a.event_id
                               where a.staff_id = s.id and le.kind = 'reward_redeemed' and a.created_at > now() - interval '30 days'))
               order by s.created_at)
             from public.counter_staff s where s.establishment_id = p_est and s.revoked_at is null), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'label', d.label, 'created_at', d.created_at, 'last_seen_at', d.last_seen_at)
               order by d.created_at)
             from public.counter_devices d where d.establishment_id = p_est and d.revoked_at is null), '[]'::jsonb));
end $$;

create or replace function public.owner_counter_staff_add(p_est uuid, p_label text, p_pin text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  id uuid;
  h text;
begin
  perform private.require_owner(p_est);
  if coalesce(trim(p_label), '') = '' or char_length(trim(p_label)) > 40 or p_pin !~ '^[0-9]{4}$' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if (select count(*) from public.counter_staff where establishment_id = p_est and revoked_at is null) >= 30 then
    raise exception 'counter_staff_limit' using errcode = 'P0001';
  end if;
  h := private.counter_pin_hash(p_est, p_pin);
  if exists (select 1 from public.counter_staff where establishment_id = p_est and pin_hash = h and revoked_at is null) then
    raise exception 'counter_pin_taken' using errcode = 'P0001';
  end if;
  insert into public.counter_staff (establishment_id, label, pin_hash) values (p_est, trim(p_label), h) returning counter_staff.id into id;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'counter.staff_add', jsonb_build_object('staff', id));
  return id;
end $$;

create or replace function public.owner_counter_staff_remove(p_est uuid, p_staff uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  update public.counter_staff set revoked_at = now() where id = p_staff and establishment_id = p_est and revoked_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'counter.staff_remove', jsonb_build_object('staff', p_staff));
end $$;

-- Code d'appairage lisible (8 caractères sans ambiguïté, ~40 bits), valable 10 minutes, usage unique.
create or replace function public.owner_counter_pairing(p_est uuid, p_label text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(8);
  code text := '';
  lbl text := coalesce(nullif(trim(p_label), ''), 'Tablette du comptoir');
begin
  perform private.require_owner(p_est);
  if char_length(lbl) > 40 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  if not private.rate_limit_hit('counter_pairing:' || p_est, 20, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(b, i) % 31) + 1, 1);
  end loop;
  insert into public.counter_pairings (code_hash, establishment_id, label, created_by, expires_at)
  values (private.hash_secret('counter-pair:' || code), p_est, lbl, auth.uid(), now() + interval '10 minutes');
  return jsonb_build_object('code', left(code, 4) || '-' || right(code, 4), 'expires_in_seconds', 600);
end $$;

create or replace function public.owner_counter_device_revoke(p_est uuid, p_device uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  update public.counter_devices set revoked_at = now() where id = p_device and establishment_id = p_est and revoked_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'counter.device_revoke', jsonb_build_object('device', p_device));
end $$;

-- ---------------------------------------------------------------------------
-- Tablette (anon : identifiée par son jeton, puis par le code de l'employé)
-- ---------------------------------------------------------------------------
create or replace function public.counter_pair(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pr public.counter_pairings;
  token text := private.random_token(32);
  norm text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  -- Plafond global des échecs (le code ne donne qu'une tablette, pas l'espace gérant).
  if private.rate_limit_count('counter_pair_fail', 600) >= 100 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select * into pr from public.counter_pairings
   where code_hash = private.hash_secret('counter-pair:' || norm) and used_at is null and expires_at > now()
   for update;
  if pr.code_hash is null then
    perform private.rate_limit_hit('counter_pair_fail', 1000000, 600);
    return jsonb_build_object('error', 'counter_pairing_invalid');
  end if;
  update public.counter_pairings set used_at = now() where code_hash = pr.code_hash;
  insert into public.counter_devices (establishment_id, label, token_hash, created_by)
  values (pr.establishment_id, pr.label, private.hash_secret(token), pr.created_by);
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (pr.establishment_id, pr.created_by, 'counter.device_pair', jsonb_build_object('label', pr.label));
  return jsonb_build_object('token', token);
end $$;

create or replace function private.counter_device(p_token text)
returns public.counter_devices language plpgsql security definer set search_path = '' as $$
declare d public.counter_devices;
begin
  select dv.* into d from public.counter_devices dv join public.establishments e on e.id = dv.establishment_id
   where dv.token_hash = private.hash_secret(coalesce(p_token, '')) and dv.revoked_at is null and e.status <> 'disabled';
  if d.id is null then raise exception 'counter_device_revoked' using errcode = 'P0001'; end if;
  -- L'appareil doit toujours appartenir à un gérant du commerce.
  if not exists (select 1 from public.memberships m where m.establishment_id = d.establishment_id and m.user_id = d.created_by
                 and m.role = 'owner' and m.revoked_at is null) then
    raise exception 'counter_device_revoked' using errcode = 'P0001';
  end if;
  return d;
end $$;

-- Code employé : null si faux (l'échec est compté, sans exception pour ne pas l'annuler).
create or replace function private.counter_staff_for(d public.counter_devices, p_pin text)
returns public.counter_staff language plpgsql security definer set search_path = '' as $$
declare s public.counter_staff;
begin
  if private.rate_limit_count('counter_pin_fail:' || d.id, 600) >= 5 then
    raise exception 'counter_locked' using errcode = 'P0001';
  end if;
  if coalesce(p_pin, '') ~ '^[0-9]{4}$' then
    select * into s from public.counter_staff
     where establishment_id = d.establishment_id and pin_hash = private.counter_pin_hash(d.establishment_id, p_pin) and revoked_at is null;
  end if;
  if s.id is null then
    perform private.rate_limit_hit('counter_pin_fail:' || d.id, 1000000, 600);
    return null;
  end if;
  update public.counter_devices set last_seen_at = now() where id = d.id and (last_seen_at is null or last_seen_at < now() - interval '5 minutes');
  return s;
end $$;

create or replace function public.counter_session(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d public.counter_devices;
begin
  d := private.counter_device(p_token);
  return jsonb_build_object('est_id', d.establishment_id, 'device_label', d.label,
    'est_name', (select name from public.establishments where id = d.establishment_id),
    'staff_count', (select count(*) from public.counter_staff where establishment_id = d.establishment_id and revoked_at is null));
end $$;

-- La tablette se délie elle-même (bouton « Délier cette tablette »).
create or replace function public.counter_unpair(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.counter_devices set revoked_at = now()
   where token_hash = private.hash_secret(coalesce(p_token, '')) and revoked_at is null;
end $$;

create or replace function public.counter_check_pin(p_token text, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.counter_devices;
  s public.counter_staff;
begin
  d := private.counter_device(p_token);
  s := private.counter_staff_for(d, p_pin);
  if s.id is null then return jsonb_build_object('error', 'counter_pin_invalid'); end if;
  return jsonb_build_object('staff_label', s.label);
end $$;

create or replace function public.counter_lookup(p_token text, p_pin text, p_scan_token text default null, p_short_code text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.counter_devices;
  s public.counter_staff;
  e public.establishments;
begin
  d := private.counter_device(p_token);
  s := private.counter_staff_for(d, p_pin);
  if s.id is null then return jsonb_build_object('error', 'counter_pin_invalid'); end if;
  select * into e from public.establishments where id = d.establishment_id;
  return private.lookup_core(e, p_scan_token, p_short_code, 'counter:' || d.id);
end $$;

create or replace function public.counter_add_stamp(p_token text, p_pin text, p_card_id uuid, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.counter_devices;
  s public.counter_staff;
  r jsonb;
begin
  d := private.counter_device(p_token);
  s := private.counter_staff_for(d, p_pin);
  if s.id is null then return jsonb_build_object('error', 'counter_pin_invalid'); end if;
  r := private.stamp_core(d.establishment_id, p_card_id, p_idempotency_key, d.created_by, false, false, null);
  insert into public.counter_actions (event_id, establishment_id, staff_id, device_id)
  values ((r->>'event_id')::bigint, d.establishment_id, s.id, d.id) on conflict (event_id) do nothing;
  return r || jsonb_build_object('staff_label', s.label);
end $$;

create or replace function public.counter_redeem_reward(p_token text, p_pin text, p_reward_id uuid, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.counter_devices;
  s public.counter_staff;
  r jsonb;
begin
  d := private.counter_device(p_token);
  s := private.counter_staff_for(d, p_pin);
  if s.id is null then return jsonb_build_object('error', 'counter_pin_invalid'); end if;
  r := private.redeem_core(d.establishment_id, p_reward_id, p_idempotency_key, d.created_by);
  insert into public.counter_actions (event_id, establishment_id, staff_id, device_id)
  values ((r->>'event_id')::bigint, d.establishment_id, s.id, d.id) on conflict (event_id) do nothing;
  return (r - 'event_id') || jsonb_build_object('staff_label', s.label);
end $$;

-- ---------------------------------------------------------------------------
-- Fiche client : chaque passage indique l'employé du comptoir quand il y en a un.
-- ---------------------------------------------------------------------------
create or replace function public.owner_client_detail(p_est uuid, p_card uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  c public.cards;
begin
  perform private.require_owner(p_est);
  select * into c from public.cards where id = p_card and establishment_id = p_est;
  if c.id is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  return jsonb_build_object(
    'card_ref', upper(left(replace(c.id::text, '-', ''), 6)),
    'created_at', c.created_at, 'revoked_at', c.revoked_at, 'stamp_balance', c.stamp_balance,
    'threshold', (select threshold from public.programs where id = c.program_id),
    'wallet', (select coalesce(jsonb_agg(distinct w.platform), '[]'::jsonb) from public.wallet_passes w where w.card_id = c.id and w.revoked_at is null),
    'groups', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(array['nouveaux', 'reguliers', 'absents', 'proches', 'cadeau']) x
               where exists (select 1 from private.est_group_cards(p_est, x, false) g where g.card_id = c.id)),
    'events', coalesce((select jsonb_agg(jsonb_build_object('kind', le.kind, 'created_at', le.created_at, 'reason', le.reason,
                          'by', (select s.label from public.counter_actions a join public.counter_staff s on s.id = a.staff_id where a.event_id = le.id))
                          order by le.id desc)
                        from (select * from public.loyalty_events where card_id = c.id order by id desc limit 50) le), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('kind', m.kind, 'body', m.body, 'created_at', m.created_at) order by m.created_at desc)
                          from (select * from public.wallet_messages where card_id = c.id order by created_at desc limit 20) m), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------------
revoke all on function
  private.counter_pin_hash(uuid, text),
  private.lookup_core(public.establishments, text, text, text),
  private.stamp_core(uuid, uuid, uuid, uuid, boolean, boolean, text),
  private.redeem_core(uuid, uuid, uuid, uuid),
  private.counter_device(text),
  private.counter_staff_for(public.counter_devices, text)
  from public, anon, authenticated;

revoke all on function
  public.owner_counter_state(uuid), public.owner_counter_staff_add(uuid, text, text), public.owner_counter_staff_remove(uuid, uuid),
  public.owner_counter_pairing(uuid, text), public.owner_counter_device_revoke(uuid, uuid),
  public.counter_pair(text), public.counter_session(text), public.counter_unpair(text), public.counter_check_pin(text, text),
  public.counter_lookup(text, text, text, text), public.counter_add_stamp(text, text, uuid, uuid),
  public.counter_redeem_reward(text, text, uuid, uuid)
  from public;

grant execute on function
  public.owner_counter_state(uuid), public.owner_counter_staff_add(uuid, text, text), public.owner_counter_staff_remove(uuid, uuid),
  public.owner_counter_pairing(uuid, text), public.owner_counter_device_revoke(uuid, uuid)
  to authenticated;

grant execute on function
  public.counter_pair(text), public.counter_session(text), public.counter_unpair(text), public.counter_check_pin(text, text),
  public.counter_lookup(text, text, text, text), public.counter_add_stamp(text, text, uuid, uuid),
  public.counter_redeem_reward(text, text, uuid, uuid)
  to anon, authenticated;
