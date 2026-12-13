-- Cumul8 : cartes Apple Wallet et Google Wallet.
-- Principes :
--  * La base fait foi. Le pass n'est qu'un reflet de la carte, régénéré à chaque changement.
--  * Identifiants opaques : numéro de série aléatoire, sans lien lisible avec la carte ni donnée personnelle.
--  * Le QR imprimé sur le pass est un identifiant de présentation dédié (kind 'wallet'), haché en base,
--    révoqué avec les autres secrets lors d'une récupération de carte (le pass est alors annulé).
--  * Aucune table n'est lisible par anon/authenticated : seules les routes serveur (service_role) y accèdent,
--    via les fonctions ci-dessous.

alter table public.card_secrets drop constraint card_secrets_kind_check;
alter table public.card_secrets add constraint card_secrets_kind_check
  check (kind in ('access', 'scan', 'recovery', 'wallet'));

create table public.wallet_passes (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null,
  card_id uuid not null,
  platform text not null check (platform in ('apple', 'google')),
  -- Numéro de série / suffixe d'objet Google : aléatoire, unique, opaque.
  serial text not null unique check (serial ~ '^[A-Za-z0-9_-]{20,64}$'),
  secret_id uuid not null references public.card_secrets(id),
  created_at timestamptz not null default now(),
  -- Date du dernier changement visible sur le pass (sert aussi de « tag » Apple).
  updated_at timestamptz not null default now(),
  revoked_at timestamptz,
  -- Suivi de la propagation vers Apple (push) et Google (PATCH), avec reprises.
  sync_pending boolean not null default false,
  sync_attempts int not null default 0,
  last_sync_at timestamptz,
  last_sync_error text check (char_length(last_sync_error) <= 500),
  foreign key (establishment_id, card_id) references public.cards(establishment_id, id) on delete cascade
);
create unique index wallet_passes_one_active on public.wallet_passes (card_id, platform) where revoked_at is null;
create index wallet_passes_pending on public.wallet_passes (updated_at) where sync_pending;

-- Appareils Apple inscrits pour recevoir les mises à jour d'un pass.
create table public.wallet_apple_registrations (
  device_library_id text not null check (char_length(device_library_id) between 1 and 128),
  serial text not null references public.wallet_passes(serial) on delete cascade,
  push_token text not null check (char_length(push_token) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (device_library_id, serial)
);
create index wallet_apple_reg_serial on public.wallet_apple_registrations (serial);

alter table public.wallet_passes enable row level security;
alter table public.wallet_apple_registrations enable row level security;
revoke all on public.wallet_passes, public.wallet_apple_registrations from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Marquage « à resynchroniser » quand ce qui est affiché sur le pass change
-- ---------------------------------------------------------------------------
create or replace function private.wallet_touch_card(p_card uuid)
returns void language sql security definer set search_path = '' as $$
  update public.wallet_passes
     set updated_at = clock_timestamp(), sync_pending = true, sync_attempts = 0, last_sync_error = null
   where card_id = p_card and revoked_at is null;
$$;

create or replace function private.wallet_touch_establishment(p_est uuid)
returns void language sql security definer set search_path = '' as $$
  update public.wallet_passes
     set updated_at = clock_timestamp(), sync_pending = true, sync_attempts = 0, last_sync_error = null
   where establishment_id = p_est and revoked_at is null;
$$;

create or replace function private.wallet_on_card_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.stamp_balance is distinct from old.stamp_balance
     or new.program_id is distinct from old.program_id
     or new.revoked_at is distinct from old.revoked_at then
    perform private.wallet_touch_card(new.id);
  end if;
  return null;
end $$;
create trigger wallet_card_change after update on public.cards
  for each row execute function private.wallet_on_card_change();

create or replace function private.wallet_on_reward_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    perform private.wallet_touch_card(new.card_id);
  end if;
  return null;
end $$;
create trigger wallet_reward_change after insert or update on public.rewards
  for each row execute function private.wallet_on_reward_change();

create or replace function private.wallet_on_establishment_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.name, new.city, new.brand_color, new.accent_color, new.status)
     is distinct from (old.name, old.city, old.brand_color, old.accent_color, old.status) then
    perform private.wallet_touch_establishment(new.id);
  end if;
  return null;
end $$;
create trigger wallet_establishment_change after update on public.establishments
  for each row execute function private.wallet_on_establishment_change();

create or replace function private.wallet_on_program_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.wallet_touch_establishment(new.establishment_id);
  return null;
end $$;
create trigger wallet_program_change after insert or update on public.programs
  for each row execute function private.wallet_on_program_change();

-- Récupération de carte (ou révocation) : le QR du pass est révoqué → le pass est annulé.
create or replace function private.wallet_on_secret_revoked()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'wallet' and new.revoked_at is not null and old.revoked_at is null then
    update public.wallet_passes
       set revoked_at = now(), updated_at = clock_timestamp(), sync_pending = true, sync_attempts = 0
     where secret_id = new.id and revoked_at is null;
  end if;
  return null;
end $$;
create trigger wallet_secret_revoked after update on public.card_secrets
  for each row execute function private.wallet_on_secret_revoked();

-- ---------------------------------------------------------------------------
-- Comptoir : le QR d'un pass Wallet est accepté comme celui de la carte web.
-- Identique à la version précédente, plus l'identifiant 'wallet' (sans durée de vie courte,
-- car le pass est fixe ; révocable par récupération).
-- ---------------------------------------------------------------------------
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
     where s.secret_hash = private.hash_secret(trim(p_scan_token))
       and ((s.kind = 'scan' and s.created_at > now() - interval '12 hours') or s.kind = 'wallet')
       and s.revoked_at is null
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
      perform private.rate_limit_hit('short_fail:' || p_est || ':' || auth.uid(), 1000000, 600);
      return jsonb_build_object('error', 'code_invalid');
    end if;
    select * into c from public.cards where id = sc.card_id and revoked_at is null;
  end if;
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  return private.staff_card_json(c, e);
end $$;

-- ---------------------------------------------------------------------------
-- Fonctions serveur (service_role uniquement)
-- ---------------------------------------------------------------------------

-- Crée (ou retrouve) le pass d'une carte pour une plateforme. Le serveur propose un numéro de série
-- et l'empreinte du QR qu'il en dérive (HMAC avec un secret serveur) ; si un pass actif existe déjà,
-- il est renvoyé tel quel et les valeurs proposées sont ignorées.
create or replace function public.wallet_ensure_pass(p_access_secret text, p_platform text, p_serial text, p_scan_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
  e public.establishments;
  existing public.wallet_passes;
  sid uuid;
begin
  if p_platform not in ('apple', 'google') or p_scan_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  c := private.card_by_access(p_access_secret);
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  select * into e from public.establishments where id = c.establishment_id;
  if e.status <> 'active' then raise exception 'establishment_inactive' using errcode = 'P0001'; end if;
  if not private.rate_limit_hit('wallet_add:' || c.id, 30, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  perform 1 from public.cards where id = c.id for update;
  select * into existing from public.wallet_passes
   where card_id = c.id and platform = p_platform and revoked_at is null;
  if existing.id is not null then
    return jsonb_build_object('serial', existing.serial, 'created', false);
  end if;
  insert into public.card_secrets (card_id, establishment_id, kind, secret_hash)
  values (c.id, c.establishment_id, 'wallet', p_scan_hash) returning id into sid;
  insert into public.wallet_passes (establishment_id, card_id, platform, serial, secret_id)
  values (c.establishment_id, c.id, p_platform, p_serial, sid);
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (c.establishment_id, null, 'wallet.add', jsonb_build_object('platform', p_platform));
  return jsonb_build_object('serial', p_serial, 'created', true);
end $$;

-- Contenu à afficher sur un pass (aucune donnée personnelle).
create or replace function public.wallet_pass_data(p_serial text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.card_state_json(c) || jsonb_build_object(
    'serial', w.serial, 'platform', w.platform,
    'voided', w.revoked_at is not null or c.revoked_at is not null or e.status = 'disabled',
    'updated_at', w.updated_at,
    'establishment', private.establishment_public_json(e))
  from public.wallet_passes w
  join public.cards c on c.id = w.card_id
  join public.establishments e on e.id = w.establishment_id
  where w.serial = p_serial;
$$;

create or replace function public.wallet_apple_register(p_device text, p_serial text, p_push_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  if not exists (select 1 from public.wallet_passes where serial = p_serial and platform = 'apple') then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  insert into public.wallet_apple_registrations (device_library_id, serial, push_token)
  values (p_device, p_serial, p_push_token)
  on conflict (device_library_id, serial) do update set push_token = excluded.push_token
  returning (xmax = 0)::int into n;
  return case when n = 1 then 'created' else 'exists' end;
end $$;

create or replace function public.wallet_apple_unregister(p_device text, p_serial text)
returns void language sql security definer set search_path = '' as $$
  delete from public.wallet_apple_registrations where device_library_id = p_device and serial = p_serial;
$$;

-- Passes d'un appareil modifiés depuis p_since (null = tous).
create or replace function public.wallet_apple_updated(p_device text, p_since timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'serials', coalesce(jsonb_agg(w.serial), '[]'::jsonb),
    'last_updated', max(w.updated_at))
  from public.wallet_apple_registrations r
  join public.wallet_passes w on w.serial = r.serial
  where r.device_library_id = p_device and (p_since is null or w.updated_at > p_since);
$$;

-- Jeton APNs refusé définitivement par Apple : on oublie l'inscription.
create or replace function public.wallet_apple_drop_token(p_push_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.wallet_apple_registrations where push_token = p_push_token;
$$;

-- Passes à propager (d'une carte précise, ou les plus anciens en attente), avec les jetons Apple.
create or replace function public.wallet_pending(p_card uuid default null, p_limit int default 50)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'updated_at'), '[]'::jsonb) from (
    select jsonb_build_object(
      'serial', w.serial, 'platform', w.platform, 'updated_at', w.updated_at, 'attempts', w.sync_attempts,
      'push_tokens', coalesce((select jsonb_agg(r.push_token) from public.wallet_apple_registrations r where r.serial = w.serial), '[]'::jsonb)) x
    from public.wallet_passes w
    where w.sync_pending and w.sync_attempts < 20 and (p_card is null or w.card_id = p_card)
    order by w.updated_at
    limit least(greatest(p_limit, 1), 200)
  ) s;
$$;

-- Résultat d'une propagation. Ne lève le drapeau que si rien n'a changé entre-temps.
create or replace function public.wallet_sync_result(p_serial text, p_seen timestamptz, p_ok boolean, p_error text)
returns void language sql security definer set search_path = '' as $$
  update public.wallet_passes set
    sync_pending = case when p_ok and updated_at <= p_seen then false else sync_pending end,
    sync_attempts = case when p_ok then 0 else sync_attempts + 1 end,
    last_sync_at = now(),
    last_sync_error = case when p_ok then null else left(p_error, 500) end
  where serial = p_serial;
$$;

-- Indicateur gérant : nombre de cartes ajoutées dans un Wallet.
create or replace function public.owner_wallet_stats(p_est uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  return (select jsonb_build_object(
    'apple', count(*) filter (where platform = 'apple'),
    'google', count(*) filter (where platform = 'google'),
    'errors', count(*) filter (where sync_pending and sync_attempts > 0))
  from public.wallet_passes where establishment_id = p_est and revoked_at is null);
end $$;

revoke all on function
  public.wallet_ensure_pass(text, text, text, text), public.wallet_pass_data(text),
  public.wallet_apple_register(text, text, text), public.wallet_apple_unregister(text, text),
  public.wallet_apple_updated(text, timestamptz), public.wallet_apple_drop_token(text),
  public.wallet_pending(uuid, int), public.wallet_sync_result(text, timestamptz, boolean, text),
  public.owner_wallet_stats(uuid)
  from public, anon, authenticated;
grant execute on function
  public.wallet_ensure_pass(text, text, text, text), public.wallet_pass_data(text),
  public.wallet_apple_register(text, text, text), public.wallet_apple_unregister(text, text),
  public.wallet_apple_updated(text, timestamptz), public.wallet_apple_drop_token(text),
  public.wallet_pending(uuid, int), public.wallet_sync_result(text, timestamptz, boolean, text)
  to service_role;
grant execute on function public.owner_wallet_stats(uuid) to authenticated;
revoke all on function private.wallet_touch_card(uuid), private.wallet_touch_establishment(uuid) from public, anon, authenticated;
