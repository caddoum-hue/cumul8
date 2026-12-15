-- Cumul8 : messages du commerçant vers ses clients, via les cartes Apple Wallet et Google Wallet.
-- Trois sortes de messages :
--  * 'promo'   : message libre écrit par le gérant, envoyé à toutes les cartes ajoutées à un Wallet ;
--  * 'cadeau'  : rappel automatique « votre cadeau vous attend », X jours après l'avoir gagné ;
--  * 'relance' : relance automatique après X jours sans passage.
-- Le message s'affiche sur la carte du Wallet et déclenche une notification sur le téléphone
-- (Apple : changeMessage d'un champ du pass ; Google : addMessage TEXT_AND_NOTIFY).
-- Limites anti-spam appliquées ici, en base, quel que soit le chemin d'appel.

create table public.wallet_message_settings (
  establishment_id uuid primary key references public.establishments(id) on delete cascade,
  gift_enabled boolean not null default true,
  gift_days int not null default 7 check (gift_days between 2 and 60),
  gift_text text not null default 'Votre cadeau vous attend : {cadeau}. Passez le récupérer !'
    check (char_length(gift_text) between 3 and 140),
  winback_enabled boolean not null default false,
  winback_days int not null default 30 check (winback_days between 14 and 180),
  winback_text text not null default 'Ça fait un moment ! Plus que {reste} tampon(s) avant votre cadeau. À bientôt ?'
    check (char_length(winback_text) between 3 and 140),
  updated_at timestamptz not null default now()
);

create table public.wallet_messages (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  -- null = message envoyé à toutes les cartes de l'établissement (promo).
  card_id uuid,
  kind text not null check (kind in ('promo', 'cadeau', 'relance')),
  body text not null check (char_length(body) between 3 and 160),
  reward_id uuid references public.rewards(id) on delete cascade,
  recipients int not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (establishment_id, card_id) references public.cards(establishment_id, id) on delete cascade,
  check ((kind = 'promo') = (card_id is null)),
  check ((kind = 'cadeau') = (reward_id is not null))
);
create index wallet_messages_card on public.wallet_messages (card_id, created_at desc) where card_id is not null;
create index wallet_messages_est on public.wallet_messages (establishment_id, created_at desc);
create unique index wallet_messages_one_per_reward on public.wallet_messages (reward_id) where reward_id is not null;

alter table public.wallet_message_settings enable row level security;
alter table public.wallet_messages enable row level security;
revoke all on public.wallet_message_settings, public.wallet_messages from anon, authenticated;

-- Dernier message transmis à Google pour ce pass (Apple n'en a pas besoin : le téléphone relit le pass).
alter table public.wallet_passes add column notified_message_id uuid;

-- ---------------------------------------------------------------------------
-- Message affiché sur un pass : le plus récent, propre à la carte ou envoyé à tous APRÈS l'ajout
-- du pass (un pass ajouté aujourd'hui ne reçoit pas la promo d'hier). Pas d'expiration ici : sur Apple,
-- un champ qui redevient vide déclencherait une notification. Google masque le message après 14 jours.
-- ---------------------------------------------------------------------------
create or replace function private.wallet_card_message(p_card uuid, p_est uuid, p_since timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'kind', m.kind, 'body', m.body, 'created_at', m.created_at)
  from public.wallet_messages m
  where m.establishment_id = p_est
    and (m.card_id = p_card or (m.card_id is null and m.created_at >= p_since))
  order by m.created_at desc
  limit 1;
$$;

create or replace function public.wallet_pass_data(p_serial text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.card_state_json(c) || jsonb_build_object(
    'serial', w.serial, 'platform', w.platform,
    'voided', w.revoked_at is not null or c.revoked_at is not null or e.status = 'disabled',
    'updated_at', w.updated_at,
    'message', private.wallet_card_message(c.id, e.id, w.created_at),
    'establishment', private.establishment_public_json(e))
  from public.wallet_passes w
  join public.cards c on c.id = w.card_id
  join public.establishments e on e.id = w.establishment_id
  where w.serial = p_serial;
$$;

create or replace function public.wallet_pending(p_card uuid default null, p_limit int default 50)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'updated_at'), '[]'::jsonb) from (
    select jsonb_build_object(
      'serial', w.serial, 'platform', w.platform, 'updated_at', w.updated_at, 'attempts', w.sync_attempts,
      'notified_message_id', w.notified_message_id,
      'push_tokens', coalesce((select jsonb_agg(r.push_token) from public.wallet_apple_registrations r where r.serial = w.serial), '[]'::jsonb)) x
    from public.wallet_passes w
    where w.sync_pending and w.sync_attempts < 20 and (p_card is null or w.card_id = p_card)
    order by w.updated_at
    limit least(greatest(p_limit, 1), 200)
  ) s;
$$;

drop function public.wallet_sync_result(text, timestamptz, boolean, text);
create or replace function public.wallet_sync_result(p_serial text, p_seen timestamptz, p_ok boolean, p_error text, p_message uuid default null)
returns void language sql security definer set search_path = '' as $$
  update public.wallet_passes set
    sync_pending = case when p_ok and updated_at <= p_seen then false else sync_pending end,
    sync_attempts = case when p_ok then 0 else sync_attempts + 1 end,
    last_sync_at = now(),
    last_sync_error = case when p_ok then null else left(p_error, 500) end,
    notified_message_id = coalesce(p_message, notified_message_id)
  where serial = p_serial;
$$;

-- Apple ne notifie que si la valeur du champ change : un texte identique au précédent reçoit la date.
create or replace function private.wallet_distinct_body(p_card uuid, p_body text)
returns text language sql stable security definer set search_path = '' as $$
  select case when exists (
    select 1 from public.wallet_messages m where m.card_id = p_card and m.body = p_body
  ) then left(p_body, 148) || ' (' || to_char(now() at time zone 'Europe/Paris', 'DD/MM') || ')' else p_body end;
$$;

create or replace function private.wallet_fill(p_text text, p_reward text, p_left int)
returns text language sql immutable set search_path = '' as $$
  select left(replace(replace(p_text, '{cadeau}', coalesce(p_reward, '')), '{reste}', greatest(p_left, 0)::text), 150);
$$;

create or replace function private.wallet_settings(p_est uuid)
returns public.wallet_message_settings language plpgsql stable security definer set search_path = '' as $$
declare
  s public.wallet_message_settings;
begin
  select * into s from public.wallet_message_settings where establishment_id = p_est;
  if not found then
    -- Valeurs par défaut (mêmes que celles de la table) tant que le gérant n'a rien enregistré.
    s.establishment_id := p_est;
    s.gift_enabled := true;
    s.gift_days := 7;
    s.gift_text := 'Votre cadeau vous attend : {cadeau}. Passez le récupérer !';
    s.winback_enabled := false;
    s.winback_days := 30;
    s.winback_text := 'Ça fait un moment ! Plus que {reste} tampon(s) avant votre cadeau. À bientôt ?';
  end if;
  return s;
end $$;

-- Limites des promos : 1 par 24 h et 3 par 7 jours glissants, par établissement.
create or replace function private.wallet_promo_quota(p_est uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'last_24h', count(*) filter (where created_at > now() - interval '24 hours'),
    'last_7d', count(*),
    'next_at', case
      when count(*) filter (where created_at > now() - interval '24 hours') >= 1
        then max(created_at) + interval '24 hours'
      when count(*) >= 3 then min(created_at) + interval '7 days'
      else null end)
  from public.wallet_messages
  where establishment_id = p_est and kind = 'promo' and created_at > now() - interval '7 days';
$$;

-- ---------------------------------------------------------------------------
-- Espace gérant
-- ---------------------------------------------------------------------------
create or replace function public.owner_wallet_messages(p_est uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  s public.wallet_message_settings;
begin
  perform private.require_owner(p_est);
  s := private.wallet_settings(p_est);
  return jsonb_build_object(
    'settings', jsonb_build_object(
      'gift_enabled', s.gift_enabled, 'gift_days', s.gift_days, 'gift_text', s.gift_text,
      'winback_enabled', s.winback_enabled, 'winback_days', s.winback_days, 'winback_text', s.winback_text),
    'recipients', (select count(distinct card_id) from public.wallet_passes where establishment_id = p_est and revoked_at is null),
    'quota', private.wallet_promo_quota(p_est),
    'sent_30d', jsonb_build_object(
      'cadeau', (select count(*) from public.wallet_messages where establishment_id = p_est and kind = 'cadeau' and created_at > now() - interval '30 days'),
      'relance', (select count(*) from public.wallet_messages where establishment_id = p_est and kind = 'relance' and created_at > now() - interval '30 days')),
    'promos', coalesce((select jsonb_agg(jsonb_build_object('body', body, 'created_at', created_at, 'recipients', recipients) order by created_at desc)
      from (select * from public.wallet_messages where establishment_id = p_est and kind = 'promo' order by created_at desc limit 10) m), '[]'::jsonb));
end $$;

create or replace function public.owner_update_message_settings(
  p_est uuid, p_gift_enabled boolean, p_gift_days int, p_gift_text text,
  p_winback_enabled boolean, p_winback_days int, p_winback_text text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  if p_gift_days not between 2 and 60 or p_winback_days not between 14 and 180
     or char_length(trim(coalesce(p_gift_text, ''))) not between 3 and 140
     or char_length(trim(coalesce(p_winback_text, ''))) not between 3 and 140 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  insert into public.wallet_message_settings as w
    (establishment_id, gift_enabled, gift_days, gift_text, winback_enabled, winback_days, winback_text, updated_at)
  values (p_est, p_gift_enabled, p_gift_days, trim(p_gift_text), p_winback_enabled, p_winback_days, trim(p_winback_text), now())
  on conflict (establishment_id) do update set
    gift_enabled = excluded.gift_enabled, gift_days = excluded.gift_days, gift_text = excluded.gift_text,
    winback_enabled = excluded.winback_enabled, winback_days = excluded.winback_days, winback_text = excluded.winback_text,
    updated_at = now();
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'wallet.settings', jsonb_build_object('gift', p_gift_enabled, 'winback', p_winback_enabled));
end $$;

create or replace function public.owner_send_promo(p_est uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  q jsonb;
  b text := regexp_replace(trim(coalesce(p_body, '')), '\s+', ' ', 'g');
  n int;
begin
  perform private.require_owner(p_est);
  if char_length(b) not between 3 and 140 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into e from public.establishments where id = p_est for update;
  if e.status <> 'active' or not (e.subscription_status = 'active' or (e.trial_ends_at is not null and now() < e.trial_ends_at)) then
    raise exception 'establishment_inactive' using errcode = 'P0001';
  end if;
  q := private.wallet_promo_quota(p_est);
  if (q->>'next_at') is not null then
    return jsonb_build_object('error', 'message_quota', 'next_at', q->>'next_at');
  end if;
  if exists (select 1 from public.wallet_messages where establishment_id = p_est and kind = 'promo'
             and lower(body) = lower(b) and created_at > now() - interval '30 days') then
    return jsonb_build_object('error', 'message_duplicate');
  end if;
  select count(distinct card_id) into n from public.wallet_passes where establishment_id = p_est and revoked_at is null;
  if n = 0 then return jsonb_build_object('error', 'no_wallet_recipients'); end if;
  insert into public.wallet_messages (establishment_id, kind, body, recipients, created_by)
  values (p_est, 'promo', b, n, auth.uid());
  perform private.wallet_touch_establishment(p_est);
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'wallet.promo', jsonb_build_object('recipients', n, 'length', char_length(b)));
  return jsonb_build_object('recipients', n);
end $$;

-- ---------------------------------------------------------------------------
-- Messages automatiques (tâche planifiée quotidienne, service_role).
-- Garde-fous : seulement les cartes ajoutées à un Wallet, établissement actif et payé/en essai,
-- un rappel par cadeau, une relance par absence, et rien si la carte a reçu un message il y a < 3 jours.
-- ---------------------------------------------------------------------------
create or replace function public.wallet_run_automations(p_limit int default 2000)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r record;
  gifts int := 0;
  winbacks int := 0;
  lim int := least(greatest(p_limit, 1), 10000);
begin
  -- Rappels « cadeau à récupérer ».
  for r in
    select rw.id as reward_id, rw.card_id, rw.establishment_id, rw.reward_label, s.gift_text
    from public.rewards rw
    join public.cards c on c.id = rw.card_id and c.revoked_at is null
    join public.establishments e on e.id = rw.establishment_id
    join lateral private.wallet_settings(e.id) s on true
    where rw.status = 'available' and s.gift_enabled
      and e.status = 'active' and (e.subscription_status = 'active' or now() < e.trial_ends_at)
      and rw.created_at <= now() - make_interval(days => s.gift_days)
      and rw.created_at > now() - make_interval(days => s.gift_days + 30)
      and exists (select 1 from public.wallet_passes w where w.card_id = c.id and w.revoked_at is null)
      and not exists (select 1 from public.wallet_messages m where m.reward_id = rw.id)
      and not exists (select 1 from public.wallet_messages m where m.card_id = c.id and m.created_at > now() - interval '3 days')
    order by rw.created_at
    limit lim
  loop
    -- Une seule ligne par carte et par passage, même si elle a plusieurs cadeaux en attente.
    continue when exists (select 1 from public.wallet_messages m where m.card_id = r.card_id and m.created_at > now() - interval '3 days');
    insert into public.wallet_messages (establishment_id, card_id, kind, body, reward_id, recipients)
    values (r.establishment_id, r.card_id, 'cadeau',
            private.wallet_distinct_body(r.card_id, private.wallet_fill(r.gift_text, r.reward_label, 0)), r.reward_id, 1);
    perform private.wallet_touch_card(r.card_id);
    gifts := gifts + 1;
  end loop;

  -- Relances après X jours sans passage (une par absence, absences de moins de X + 90 jours).
  for r in
    select c.id as card_id, c.establishment_id, p.threshold - c.stamp_balance as left_stamps, p.reward_label, s.winback_text
    from public.cards c
    join public.programs p on p.id = c.program_id
    join public.establishments e on e.id = c.establishment_id
    join lateral private.wallet_settings(e.id) s on true
    where c.revoked_at is null and s.winback_enabled
      and e.status = 'active' and (e.subscription_status = 'active' or now() < e.trial_ends_at)
      and coalesce(c.last_stamp_at, c.created_at) <= now() - make_interval(days => s.winback_days)
      and coalesce(c.last_stamp_at, c.created_at) > now() - make_interval(days => s.winback_days + 90)
      and exists (select 1 from public.wallet_passes w where w.card_id = c.id and w.revoked_at is null)
      and not exists (select 1 from public.wallet_messages m where m.card_id = c.id and m.kind = 'relance'
                      and m.created_at > coalesce(c.last_stamp_at, c.created_at))
      and not exists (select 1 from public.wallet_messages m where m.card_id = c.id and m.created_at > now() - interval '3 days')
    order by coalesce(c.last_stamp_at, c.created_at)
    limit greatest(lim - gifts, 0)
  loop
    insert into public.wallet_messages (establishment_id, card_id, kind, body, recipients)
    values (r.establishment_id, r.card_id, 'relance',
            private.wallet_distinct_body(r.card_id, private.wallet_fill(r.winback_text, r.reward_label, r.left_stamps)), 1);
    perform private.wallet_touch_card(r.card_id);
    winbacks := winbacks + 1;
  end loop;

  return jsonb_build_object('cadeau', gifts, 'relance', winbacks);
end $$;

revoke all on function
  private.wallet_card_message(uuid, uuid, timestamptz), private.wallet_distinct_body(uuid, text),
  private.wallet_fill(text, text, int), private.wallet_settings(uuid), private.wallet_promo_quota(uuid)
  from public, anon, authenticated;
revoke all on function
  public.wallet_pass_data(text), public.wallet_pending(uuid, int),
  public.wallet_sync_result(text, timestamptz, boolean, text, uuid), public.wallet_run_automations(int),
  public.owner_wallet_messages(uuid), public.owner_update_message_settings(uuid, boolean, int, text, boolean, int, text),
  public.owner_send_promo(uuid, text)
  from public, anon, authenticated;
grant execute on function
  public.wallet_pass_data(text), public.wallet_pending(uuid, int),
  public.wallet_sync_result(text, timestamptz, boolean, text, uuid), public.wallet_run_automations(int)
  to service_role;
grant execute on function
  public.owner_wallet_messages(uuid), public.owner_update_message_settings(uuid, boolean, int, text, boolean, int, text),
  public.owner_send_promo(uuid, text)
  to authenticated;
