-- Cumul8 : socle tranche 1
-- Établissements, appartenances, invitations, programmes versionnés, cartes,
-- secrets de carte, registre de fidélité immuable, récompenses, audit.
-- Principe : RLS partout, refus par défaut, aucune écriture directe depuis
-- les rôles anon/authenticated. Toutes les mutations passent par des
-- fonctions SECURITY DEFINER qui vérifient auth.uid() et l'établissement.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Utilitaires
-- ---------------------------------------------------------------------------
create or replace function private.random_token(nbytes int)
returns text language sql volatile set search_path = '' as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(nbytes), 'base64'), '='), '+/', '-_');
$$;

create or replace function private.hash_secret(secret text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(convert_to(secret, 'UTF8'), 'sha256'), 'hex');
$$;

-- Code de récupération lisible : 16 caractères (80 bits), groupes de 4.
create or replace function private.random_recovery_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- 31 symboles sans ambiguïté
  b bytea := extensions.gen_random_bytes(32);
  out text := '';
  i int;
begin
  -- 31^16 ≈ 2^79. Biais négligeable (256 mod 31 = 8) sur ce volume.
  for i in 0..15 loop
    out := out || substr(alphabet, (get_byte(b, i) % 31) + 1, 1);
    if i in (3, 7, 11) then out := out || '-'; end if;
  end loop;
  return out;
end $$;

create or replace function private.normalize_recovery_code(code text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(upper(coalesce(code, '')), '[^A-Z0-9]', '', 'g');
$$;

-- ---------------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  -- Jamais modifiable par l'utilisateur : réservé à une opération manuelle en base.
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 80));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Établissements et équipe
-- ---------------------------------------------------------------------------
create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{1,46})[a-z0-9]$'),
  name text not null check (char_length(name) between 2 and 80),
  sector text not null default 'cafe' check (sector in ('cafe', 'snack', 'boulangerie', 'barber', 'restaurant', 'autre')),
  city text check (char_length(city) <= 80),
  brand_color text not null default '#0B1B3F' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color text not null default '#60A5FA' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  poster_phrase text check (char_length(poster_phrase) <= 160),
  status text not null default 'draft' check (status in ('draft', 'active', 'disabled')),
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  -- 'none' tant que Stripe n'est pas branché. Aucun débit en mode pilote.
  subscription_status text not null default 'none' check (subscription_status in ('none', 'active', 'past_due', 'canceled')),
  scan_cooldown_seconds int not null default 120 check (scan_cooldown_seconds between 0 and 86400),
  is_demo boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check ((trial_started_at is null) = (trial_ends_at is null))
);

create table public.memberships (
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id),
  primary key (establishment_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id) where revoked_at is null;

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null default 'staff' check (role = 'staff'),
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id),
  revoked_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index invitations_est_idx on public.invitations (establishment_id);

-- ---------------------------------------------------------------------------
-- Programme de fidélité versionné
-- ---------------------------------------------------------------------------
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  version int not null check (version >= 1),
  eligible_purchase text not null check (char_length(eligible_purchase) between 2 and 120),
  threshold int not null check (threshold between 2 and 50),
  reward_label text not null check (char_length(reward_label) between 2 and 120),
  conditions text not null default '' check (char_length(conditions) <= 600),
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  unique (establishment_id, version),
  unique (establishment_id, id)
);
create unique index programs_one_current on public.programs (establishment_id) where is_current;

-- ---------------------------------------------------------------------------
-- Cartes client (aucune donnée personnelle obligatoire)
-- ---------------------------------------------------------------------------
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  program_id uuid not null,
  -- Progression du cycle en cours (0 .. threshold-1). Dérivée du registre,
  -- maintenue sous verrou par les fonctions de crédit.
  stamp_balance int not null default 0 check (stamp_balance >= 0),
  last_stamp_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (establishment_id, id),
  foreign key (establishment_id, program_id) references public.programs(establishment_id, id)
);
create index cards_est_created_idx on public.cards (establishment_id, created_at);

-- Secrets de carte : jamais stockés en clair.
--  access   = consultation de la carte (cookie navigateur / lien privé)
--  scan     = identifiant de présentation affiché en QR, renouvelé à chaque ouverture
--  recovery = code de récupération à conserver séparément
create table public.card_secrets (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  establishment_id uuid not null,
  kind text not null check (kind in ('access', 'scan', 'recovery')),
  secret_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  foreign key (establishment_id, card_id) references public.cards(establishment_id, id)
);
create index card_secrets_card_idx on public.card_secrets (card_id, kind) where revoked_at is null;

-- Code manuel éphémère (6 chiffres), alternative au scan caméra.
create table public.card_short_codes (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null,
  card_id uuid not null,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (establishment_id, card_id) references public.cards(establishment_id, id) on delete cascade
);
create index card_short_codes_lookup on public.card_short_codes (establishment_id, code_hash, expires_at);

-- ---------------------------------------------------------------------------
-- Registre de fidélité immuable et récompenses
-- ---------------------------------------------------------------------------
create table public.loyalty_events (
  id bigint generated always as identity primary key,
  establishment_id uuid not null,
  card_id uuid not null,
  program_id uuid not null,
  kind text not null check (kind in ('stamp', 'stamp_reversal', 'reward_redeemed')),
  delta int not null,
  actor_user_id uuid not null references auth.users(id),
  idempotency_key uuid not null,
  reverses_event_id bigint references public.loyalty_events(id),
  reason text check (char_length(reason) <= 300),
  cooldown_override boolean not null default false,
  created_at timestamptz not null default now(),
  unique (establishment_id, idempotency_key),
  foreign key (establishment_id, card_id) references public.cards(establishment_id, id),
  foreign key (establishment_id, program_id) references public.programs(establishment_id, id),
  check ((kind = 'stamp' and delta = 1 and reverses_event_id is null)
      or (kind = 'stamp_reversal' and delta = -1 and reverses_event_id is not null and reason is not null)
      or (kind = 'reward_redeemed' and delta = 0 and reverses_event_id is null))
);
create unique index loyalty_events_one_reversal on public.loyalty_events (reverses_event_id) where reverses_event_id is not null;
create index loyalty_events_card_idx on public.loyalty_events (card_id, created_at);
create index loyalty_events_est_idx on public.loyalty_events (establishment_id, created_at);

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null,
  card_id uuid not null,
  program_id uuid not null,
  reward_label text not null,
  earned_event_id bigint not null unique references public.loyalty_events(id),
  status text not null default 'available' check (status in ('available', 'redeemed', 'cancelled')),
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id),
  redeem_event_id bigint unique references public.loyalty_events(id),
  cancelled_at timestamptz,
  cancel_event_id bigint unique references public.loyalty_events(id),
  created_at timestamptz not null default now(),
  foreign key (establishment_id, card_id) references public.cards(establishment_id, id),
  foreign key (establishment_id, program_id) references public.programs(establishment_id, id),
  check ((status = 'redeemed') = (redeemed_at is not null and redeem_event_id is not null)),
  check ((status = 'cancelled') = (cancelled_at is not null))
);
create index rewards_card_idx on public.rewards (card_id, status);

create or replace function private.forbid_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'immutable_ledger' using errcode = 'P0001';
end $$;

create trigger loyalty_events_immutable
  before update or delete on public.loyalty_events
  for each row execute function private.forbid_mutation();

-- ---------------------------------------------------------------------------
-- Audit et limites de débit
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  establishment_id uuid references public.establishments(id) on delete set null,
  actor_user_id uuid references auth.users(id),
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_est_idx on public.audit_log (establishment_id, created_at);

create trigger audit_log_immutable
  before update or delete on public.audit_log
  for each row execute function private.forbid_mutation();

create table private.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);

-- Retourne false si la limite est dépassée. Compte chaque appel.
create or replace function private.rate_limit_hit(p_bucket text, p_max int, p_window_seconds int)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n int;
begin
  insert into private.rate_limits as r (bucket, window_start, hits) values (p_bucket, w, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning hits into n;
  return n <= p_max;
end $$;

create or replace function private.rate_limit_count(p_bucket text, p_window_seconds int)
returns int language sql stable security definer set search_path = '' as $$
  select coalesce(max(hits), 0) from private.rate_limits
  where bucket = p_bucket
    and window_start = to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
$$;

-- ---------------------------------------------------------------------------
-- Prédicats de droits (utilisés par RLS et par les fonctions)
-- ---------------------------------------------------------------------------
create or replace function private.member_role(p_est uuid)
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.memberships m
  join public.establishments e on e.id = m.establishment_id
  where m.establishment_id = p_est and m.user_id = auth.uid()
    and m.revoked_at is null and e.status <> 'disabled';
$$;

create or replace function private.is_member(p_est uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.member_role(p_est) is not null;
$$;

create or replace function private.is_owner(p_est uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.member_role(p_est) = 'owner';
$$;

create or replace function private.require_member(p_est uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare r text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  r := private.member_role(p_est);
  if r is null then raise exception 'forbidden' using errcode = '42501'; end if;
  return r;
end $$;

create or replace function private.require_owner(p_est uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if private.require_member(p_est) <> 'owner' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

-- Un établissement peut-il créditer des tampons maintenant ?
create or replace function private.can_stamp(e public.establishments)
returns boolean language sql stable set search_path = '' as $$
  select e.status = 'active'
     and (e.subscription_status = 'active' or (e.trial_ends_at is not null and now() < e.trial_ends_at));
$$;

grant usage on schema private to authenticated, anon;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.member_role(uuid), private.is_member(uuid), private.is_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS : lecture seulement pour les membres, rien en écriture directe.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.establishments enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.programs enable row level security;
alter table public.cards enable row level security;
alter table public.card_secrets enable row level security;
alter table public.card_short_codes enable row level security;
alter table public.loyalty_events enable row level security;
alter table public.rewards enable row level security;
alter table public.audit_log enable row level security;
alter table private.rate_limits enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.profiles, public.establishments, public.memberships, public.invitations,
  public.programs, public.cards, public.loyalty_events, public.rewards, public.audit_log to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy profiles_self_read on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- Le gérant voit le nom affiché de son équipe.
create policy profiles_team_read on public.profiles for select to authenticated
  using (exists (select 1 from public.memberships m
                 where m.user_id = profiles.id and private.is_owner(m.establishment_id)));

create policy establishments_member_read on public.establishments for select to authenticated
  using (private.is_member(id));

create policy memberships_self_read on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or private.is_owner(establishment_id));

create policy invitations_owner_read on public.invitations for select to authenticated
  using (private.is_owner(establishment_id));

create policy programs_member_read on public.programs for select to authenticated
  using (private.is_member(establishment_id));

-- Cartes, registre et cadeaux : gérant uniquement en lecture directe.
-- L'employé passe par les fonctions de scan qui ne renvoient que le nécessaire.
create policy cards_owner_read on public.cards for select to authenticated
  using (private.is_owner(establishment_id));
create policy events_owner_read on public.loyalty_events for select to authenticated
  using (private.is_owner(establishment_id));
create policy rewards_owner_read on public.rewards for select to authenticated
  using (private.is_owner(establishment_id));
create policy audit_owner_read on public.audit_log for select to authenticated
  using (establishment_id is not null and private.is_owner(establishment_id));
-- card_secrets, card_short_codes, rate_limits : aucune politique = aucun accès.
