-- Cumul8 : relances et connaissance client (étude mission B, lot P0 + avis Google + anniversaire).
--  * Relances automatiques nouvelles : bienvenue (après l'ajout au Wallet), « plus qu'un tampon »
--    (juste après le tampon), anniversaire (facultatif, activé par le commerçant).
--  * Promo ciblée sur un groupe de clients (calculé sans donnée personnelle).
--  * Suivi : clients revenus dans les 7 jours après un message.
--  * Lien « Laisser un avis Google » sur la carte (jamais conditionné ni récompensé).
--  * Prénom et date d'anniversaire (jour/mois) donnés par le client, facultatifs, supprimables.
-- Rien n'est demandé pour créer une carte : elle reste sans nom ni téléphone.

-- ---------------------------------------------------------------------------
-- Réglages des nouveaux messages automatiques
-- ---------------------------------------------------------------------------
alter table public.wallet_message_settings
  add column welcome_enabled boolean not null default true,
  add column welcome_text text not null default 'Bienvenue chez {commerce} ! {cadeau} vous attend au bout de {seuil} tampons.'
    check (char_length(welcome_text) between 3 and 140),
  add column almost_enabled boolean not null default true,
  add column almost_text text not null default 'Plus qu''un tampon avant votre cadeau : {cadeau} !'
    check (char_length(almost_text) between 3 and 140),
  add column birthday_enabled boolean not null default false,
  add column birthday_text text not null default 'Joyeux anniversaire {prenom} ! Pour l''occasion : {cadeau_anniv}. Montrez ce message en caisse.'
    check (char_length(birthday_text) between 3 and 140),
  add column birthday_gift text not null default 'une petite surprise'
    check (char_length(birthday_gift) between 2 and 60);

alter table public.wallet_messages drop constraint wallet_messages_kind_check;
alter table public.wallet_messages add constraint wallet_messages_kind_check
  check (kind in ('promo', 'cadeau', 'relance', 'bienvenue', 'presque', 'anniversaire'));

-- Groupe visé par une promo ('all' = toutes les cartes Wallet, comme avant).
alter table public.wallet_messages add column audience text not null default 'all'
  check (audience in ('all', 'nouveaux', 'reguliers', 'absents', 'proches', 'cadeau'));

-- Destinataires figés d'une promo ciblée (le groupe change tous les jours).
create table public.wallet_message_targets (
  message_id uuid not null references public.wallet_messages(id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  primary key (message_id, card_id)
);
create index wallet_message_targets_card on public.wallet_message_targets (card_id);
alter table public.wallet_message_targets enable row level security;
revoke all on public.wallet_message_targets from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profil facultatif du client : prénom et/ou jour + mois d'anniversaire (jamais l'année).
-- Écrit et effacé par le client lui-même, depuis sa carte. Lisible par aucun compte.
-- ---------------------------------------------------------------------------
create table public.card_profiles (
  card_id uuid primary key references public.cards(id) on delete cascade,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  first_name text check (char_length(first_name) between 1 and 40),
  birth_day int check (birth_day between 1 and 31),
  birth_month int check (birth_month between 1 and 12),
  consent_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((birth_day is null) = (birth_month is null)),
  check (first_name is not null or birth_day is not null)
);
create index card_profiles_birthday on public.card_profiles (birth_month, birth_day) where birth_day is not null;
alter table public.card_profiles enable row level security;
revoke all on public.card_profiles from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Lien d'avis Google du commerce (adresse Google uniquement).
-- ---------------------------------------------------------------------------
alter table public.establishments add column google_review_url text
  check (char_length(google_review_url) <= 300
     and google_review_url ~ '^https://(g\.page|search\.google\.com|www\.google\.[a-z.]{2,6}|google\.[a-z.]{2,6}|maps\.app\.goo\.gl|maps\.google\.[a-z.]{2,6})/[^[:space:]<>"'']*$');

create or replace function private.establishment_public_json(e public.establishments)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'sector', e.sector, 'city', e.city,
    'brand_color', e.brand_color, 'accent_color', e.accent_color,
    'stamp_icon', coalesce(e.stamp_icon, e.sector), 'stamp_color', e.stamp_color, 'text_color', e.text_color,
    'show_name', e.show_name, 'design_version', e.design_version,
    'logo_v', (select (extract(epoch from i.updated_at) * 1000)::bigint from public.establishment_images i where i.establishment_id = e.id and i.kind = 'logo'),
    'banner_v', (select (extract(epoch from i.updated_at) * 1000)::bigint from public.establishment_images i where i.establishment_id = e.id and i.kind = 'banniere'),
    'review_url', e.google_review_url,
    'accepting', private.can_stamp(e),
    'program', (select jsonb_build_object('eligible_purchase', p.eligible_purchase, 'threshold', p.threshold,
                                          'reward_label', p.reward_label, 'conditions', p.conditions)
                from public.programs p where p.establishment_id = e.id and p.is_current));
$$;

create or replace function public.owner_set_review_url(p_est uuid, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u text := nullif(trim(coalesce(p_url, '')), '');
begin
  perform private.require_owner(p_est);
  if u is not null and (char_length(u) > 300 or u !~ '^https://(g\.page|search\.google\.com|www\.google\.[a-z.]{2,6}|google\.[a-z.]{2,6}|maps\.app\.goo\.gl|maps\.google\.[a-z.]{2,6})/[^[:space:]<>"'']*$') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  update public.establishments set google_review_url = u where id = p_est;
  perform private.wallet_touch_establishment(p_est);
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'review_url.update', jsonb_build_object('set', u is not null));
end $$;

-- ---------------------------------------------------------------------------
-- Profil côté client (avec le secret de sa carte, comme card_view)
-- ---------------------------------------------------------------------------
create or replace function public.card_profile_get(p_access_secret text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  c public.cards;
begin
  c := private.card_by_access(p_access_secret);
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  return (select jsonb_build_object('first_name', p.first_name, 'birth_day', p.birth_day, 'birth_month', p.birth_month)
          from public.card_profiles p where p.card_id = c.id);
end $$;

create or replace function public.card_profile_set(p_access_secret text, p_first_name text, p_day int, p_month int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
  n text := nullif(regexp_replace(trim(coalesce(p_first_name, '')), '\s+', ' ', 'g'), '');
begin
  c := private.card_by_access(p_access_secret);
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  if not private.rate_limit_hit('card_profile:' || c.id, 20, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  -- Prénom : lettres, espaces, apostrophes, traits d'union. Date : valide sur une année bissextile (29/02 permis).
  if (n is not null and (char_length(n) > 40 or n !~ '^[[:alpha:]][[:alpha:] ''’.-]*$'))
     or ((p_day is null) <> (p_month is null))
     or (p_day is not null and (p_month not between 1 and 12 or p_day < 1
         or p_day > extract(day from (make_date(2000, p_month, 1) + interval '1 month - 1 day'))))
     or (n is null and p_day is null) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  insert into public.card_profiles as cp (card_id, establishment_id, first_name, birth_day, birth_month)
  values (c.id, c.establishment_id, n, p_day, p_month)
  on conflict (card_id) do update set first_name = excluded.first_name, birth_day = excluded.birth_day,
    birth_month = excluded.birth_month, updated_at = now();
  return jsonb_build_object('first_name', n, 'birth_day', p_day, 'birth_month', p_month);
end $$;

create or replace function public.card_profile_delete(p_access_secret text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
begin
  c := private.card_by_access(p_access_secret);
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  delete from public.card_profiles where card_id = c.id;
end $$;

-- ---------------------------------------------------------------------------
-- Messages : remplissage des variables, groupes, message affiché sur un pass
-- ---------------------------------------------------------------------------
create or replace function private.wallet_fill_all(p_text text, p_reward text, p_left int, p_name text,
                                                   p_threshold int, p_first text, p_gift text)
returns text language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(regexp_replace(
    replace(replace(replace(replace(replace(replace(p_text,
      '{cadeau_anniv}', coalesce(p_gift, '')),
      '{cadeau}', coalesce(p_reward, '')),
      '{reste}', greatest(coalesce(p_left, 0), 0)::text),
      '{commerce}', coalesce(p_name, '')),
      '{seuil}', coalesce(p_threshold, 0)::text),
      '{prenom}', coalesce(p_first, '')),
    '\s+([,.])', '\1', 'g'), '\s+', ' ', 'g')), 150);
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
    s.welcome_enabled := true;
    s.welcome_text := 'Bienvenue chez {commerce} ! {cadeau} vous attend au bout de {seuil} tampons.';
    s.almost_enabled := true;
    s.almost_text := 'Plus qu''un tampon avant votre cadeau : {cadeau} !';
    s.birthday_enabled := false;
    s.birthday_text := 'Joyeux anniversaire {prenom} ! Pour l''occasion : {cadeau_anniv}. Montrez ce message en caisse.';
    s.birthday_gift := 'une petite surprise';
  end if;
  return s;
end $$;

-- Cartes ajoutées à un Wallet qui appartiennent à un groupe. Aucune donnée personnelle utilisée.
create or replace function private.wallet_group_cards(p_est uuid, p_group text)
returns table (card_id uuid) language sql stable security definer set search_path = '' as $$
  select c.id from public.cards c
  join public.programs p on p.id = c.program_id
  where c.establishment_id = p_est and c.revoked_at is null
    and exists (select 1 from public.wallet_passes w where w.card_id = c.id and w.revoked_at is null)
    and case p_group
      when 'all' then true
      when 'nouveaux' then c.created_at > now() - interval '30 days'
      when 'reguliers' then (select count(*) from public.loyalty_events le
                             where le.card_id = c.id and le.kind = 'stamp' and le.created_at > now() - interval '30 days') >= 3
      when 'absents' then coalesce(c.last_stamp_at, c.created_at) <= now() - interval '30 days'
      when 'proches' then c.stamp_balance > 0 and p.threshold - c.stamp_balance <= 2
      when 'cadeau' then exists (select 1 from public.rewards r where r.card_id = c.id and r.status = 'available')
      else false end;
$$;

create or replace function private.wallet_card_message(p_card uuid, p_est uuid, p_since timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'kind', m.kind, 'body', m.body, 'created_at', m.created_at)
  from public.wallet_messages m
  where m.establishment_id = p_est
    and (m.card_id = p_card
         or (m.card_id is null and m.created_at >= p_since
             and (m.audience = 'all'
                  or exists (select 1 from public.wallet_message_targets t where t.message_id = m.id and t.card_id = p_card))))
  order by m.created_at desc
  limit 1;
$$;

-- Clients revenus (au moins un tampon) dans les 7 jours qui suivent un message.
create or replace function private.wallet_message_returned(m public.wallet_messages)
returns int language sql stable security definer set search_path = '' as $$
  select count(distinct le.card_id)::int
  from public.loyalty_events le
  where le.establishment_id = m.establishment_id and le.kind = 'stamp'
    and le.created_at > m.created_at and le.created_at <= m.created_at + interval '7 days'
    and case
      when m.card_id is not null then le.card_id = m.card_id
      when m.audience <> 'all' then exists (select 1 from public.wallet_message_targets t where t.message_id = m.id and t.card_id = le.card_id)
      else exists (select 1 from public.wallet_passes w where w.card_id = le.card_id and w.created_at <= m.created_at)
    end;
$$;

-- ---------------------------------------------------------------------------
-- « Plus qu'un tampon » : créé au moment du tampon, dans la même transaction.
-- ---------------------------------------------------------------------------
create or replace function private.wallet_on_almost()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  p public.programs;
  e public.establishments;
  s public.wallet_message_settings;
begin
  if new.stamp_balance <= old.stamp_balance or new.revoked_at is not null then return null; end if;
  select * into p from public.programs where id = new.program_id;
  if p.threshold < 3 or new.stamp_balance <> p.threshold - 1 then return null; end if;
  s := private.wallet_settings(new.establishment_id);
  if not s.almost_enabled then return null; end if;
  if not exists (select 1 from public.wallet_passes w where w.card_id = new.id and w.revoked_at is null) then return null; end if;
  if exists (select 1 from public.wallet_messages m where m.card_id = new.id and m.kind = 'presque'
             and m.created_at > now() - interval '1 day') then return null; end if;
  select * into e from public.establishments where id = new.establishment_id;
  insert into public.wallet_messages (establishment_id, card_id, kind, body, recipients)
  values (new.establishment_id, new.id, 'presque',
          private.wallet_distinct_body(new.id, private.wallet_fill_all(s.almost_text, p.reward_label, 1, e.name, p.threshold, null, null)), 1);
  perform private.wallet_touch_card(new.id);
  return null;
end $$;
create trigger wallet_almost after update of stamp_balance on public.cards
  for each row execute function private.wallet_on_almost();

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
      'winback_enabled', s.winback_enabled, 'winback_days', s.winback_days, 'winback_text', s.winback_text,
      'welcome_enabled', s.welcome_enabled, 'welcome_text', s.welcome_text,
      'almost_enabled', s.almost_enabled, 'almost_text', s.almost_text,
      'birthday_enabled', s.birthday_enabled, 'birthday_text', s.birthday_text, 'birthday_gift', s.birthday_gift),
    'recipients', (select count(distinct card_id) from public.wallet_passes where establishment_id = p_est and revoked_at is null),
    'groups', (select jsonb_object_agg(g, (select count(*) from private.wallet_group_cards(p_est, g)))
               from unnest(array['all', 'nouveaux', 'reguliers', 'absents', 'proches', 'cadeau']) g),
    'birthdays_known', (select count(*) from public.card_profiles cp join public.cards c on c.id = cp.card_id
                        where cp.establishment_id = p_est and cp.birth_day is not null and c.revoked_at is null),
    'quota', private.wallet_promo_quota(p_est),
    'sent_30d', (select jsonb_object_agg(k, (select count(*) from public.wallet_messages
                   where establishment_id = p_est and kind = k and created_at > now() - interval '30 days'))
                 from unnest(array['cadeau', 'relance', 'bienvenue', 'presque', 'anniversaire']) k),
    -- Suivi des messages automatiques envoyés il y a 7 à 37 jours (fenêtre de 7 jours terminée).
    'impact_auto', (select jsonb_build_object(
        'sent', count(*),
        'returned', coalesce(sum(case when private.wallet_message_returned(m) > 0 then 1 else 0 end), 0))
      from public.wallet_messages m
      where m.establishment_id = p_est and m.kind <> 'promo'
        and m.created_at <= now() - interval '7 days' and m.created_at > now() - interval '37 days'),
    'promos', coalesce((select jsonb_agg(jsonb_build_object(
        'body', m.body, 'created_at', m.created_at, 'recipients', m.recipients, 'audience', m.audience,
        'returned', private.wallet_message_returned(m),
        'window_done', m.created_at <= now() - interval '7 days') order by m.created_at desc)
      from (select * from public.wallet_messages where establishment_id = p_est and kind = 'promo' order by created_at desc limit 10) m), '[]'::jsonb));
end $$;

drop function public.owner_update_message_settings(uuid, boolean, int, text, boolean, int, text);
create or replace function public.owner_update_message_settings(
  p_est uuid, p_gift_enabled boolean, p_gift_days int, p_gift_text text,
  p_winback_enabled boolean, p_winback_days int, p_winback_text text,
  p_welcome_enabled boolean default null, p_welcome_text text default null,
  p_almost_enabled boolean default null, p_almost_text text default null,
  p_birthday_enabled boolean default null, p_birthday_text text default null, p_birthday_gift text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cur public.wallet_message_settings;
  t_ok boolean;
begin
  perform private.require_owner(p_est);
  cur := private.wallet_settings(p_est);
  -- Paramètres absents : on garde la valeur actuelle (compatibilité avec l'ancien formulaire).
  p_welcome_enabled := coalesce(p_welcome_enabled, cur.welcome_enabled);
  p_welcome_text := coalesce(nullif(trim(p_welcome_text), ''), cur.welcome_text);
  p_almost_enabled := coalesce(p_almost_enabled, cur.almost_enabled);
  p_almost_text := coalesce(nullif(trim(p_almost_text), ''), cur.almost_text);
  p_birthday_enabled := coalesce(p_birthday_enabled, cur.birthday_enabled);
  p_birthday_text := coalesce(nullif(trim(p_birthday_text), ''), cur.birthday_text);
  p_birthday_gift := coalesce(nullif(trim(p_birthday_gift), ''), cur.birthday_gift);
  t_ok := char_length(trim(coalesce(p_gift_text, ''))) between 3 and 140
      and char_length(trim(coalesce(p_winback_text, ''))) between 3 and 140
      and char_length(p_welcome_text) between 3 and 140
      and char_length(p_almost_text) between 3 and 140
      and char_length(p_birthday_text) between 3 and 140
      and char_length(p_birthday_gift) between 2 and 60;
  if p_gift_days not between 2 and 60 or p_winback_days not between 14 and 180 or not t_ok then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  insert into public.wallet_message_settings as w
    (establishment_id, gift_enabled, gift_days, gift_text, winback_enabled, winback_days, winback_text,
     welcome_enabled, welcome_text, almost_enabled, almost_text, birthday_enabled, birthday_text, birthday_gift, updated_at)
  values (p_est, p_gift_enabled, p_gift_days, trim(p_gift_text), p_winback_enabled, p_winback_days, trim(p_winback_text),
          p_welcome_enabled, p_welcome_text, p_almost_enabled, p_almost_text, p_birthday_enabled, p_birthday_text, p_birthday_gift, now())
  on conflict (establishment_id) do update set
    gift_enabled = excluded.gift_enabled, gift_days = excluded.gift_days, gift_text = excluded.gift_text,
    winback_enabled = excluded.winback_enabled, winback_days = excluded.winback_days, winback_text = excluded.winback_text,
    welcome_enabled = excluded.welcome_enabled, welcome_text = excluded.welcome_text,
    almost_enabled = excluded.almost_enabled, almost_text = excluded.almost_text,
    birthday_enabled = excluded.birthday_enabled, birthday_text = excluded.birthday_text, birthday_gift = excluded.birthday_gift,
    updated_at = now();
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'wallet.settings', jsonb_build_object('gift', p_gift_enabled, 'winback', p_winback_enabled,
          'welcome', p_welcome_enabled, 'almost', p_almost_enabled, 'birthday', p_birthday_enabled));
end $$;

drop function public.owner_send_promo(uuid, text);
create or replace function public.owner_send_promo(p_est uuid, p_body text, p_audience text default 'all')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  q jsonb;
  b text := regexp_replace(trim(coalesce(p_body, '')), '\s+', ' ', 'g');
  a text := coalesce(p_audience, 'all');
  n int;
  mid uuid;
begin
  perform private.require_owner(p_est);
  if char_length(b) not between 3 and 140
     or a not in ('all', 'nouveaux', 'reguliers', 'absents', 'proches', 'cadeau') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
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
  select count(*) into n from private.wallet_group_cards(p_est, a);
  if n = 0 then
    return jsonb_build_object('error', case when a = 'all' then 'no_wallet_recipients' else 'no_group_recipients' end);
  end if;
  insert into public.wallet_messages (establishment_id, kind, body, recipients, created_by, audience)
  values (p_est, 'promo', b, n, auth.uid(), a) returning id into mid;
  if a = 'all' then
    perform private.wallet_touch_establishment(p_est);
  else
    insert into public.wallet_message_targets (message_id, card_id)
    select mid, g.card_id from private.wallet_group_cards(p_est, a) g;
    update public.wallet_passes
       set updated_at = clock_timestamp(), sync_pending = true, sync_attempts = 0, last_sync_error = null
     where revoked_at is null and card_id in (select t.card_id from public.wallet_message_targets t where t.message_id = mid);
  end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'wallet.promo', jsonb_build_object('recipients', n, 'length', char_length(b), 'audience', a));
  return jsonb_build_object('recipients', n);
end $$;

-- ---------------------------------------------------------------------------
-- Messages automatiques (tâche planifiée quotidienne, service_role).
-- Ordre : anniversaire, rappel cadeau, relance absent, bienvenue. Garde-fou « 3 jours » inchangé,
-- sauf pour l'anniversaire (une fois par an).
-- ---------------------------------------------------------------------------
create or replace function public.wallet_run_automations(p_limit int default 2000)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r record;
  births int := 0;
  gifts int := 0;
  winbacks int := 0;
  welcomes int := 0;
  lim int := least(greatest(p_limit, 1), 10000);
  today date := (now() at time zone 'Europe/Paris')::date;
  d int := extract(day from today);
  mo int := extract(month from today);
  -- 29 février fêté le 28 les années non bissextiles.
  leap_extra boolean := mo = 2 and d = 28 and extract(day from (make_date(extract(year from today)::int, 3, 1) - 1)) = 28;
begin
  -- Anniversaires (le client a donné son jour et son mois ; le commerçant a activé le message).
  for r in
    select c.id as card_id, c.establishment_id, e.name, cp.first_name, s.birthday_text, s.birthday_gift,
           p.reward_label, p.threshold, p.threshold - c.stamp_balance as left_stamps
    from public.card_profiles cp
    join public.cards c on c.id = cp.card_id and c.revoked_at is null
    join public.programs p on p.id = c.program_id
    join public.establishments e on e.id = c.establishment_id
    join lateral private.wallet_settings(e.id) s on true
    where s.birthday_enabled and cp.birth_day is not null
      and ((cp.birth_month = mo and cp.birth_day = d) or (leap_extra and cp.birth_month = 2 and cp.birth_day = 29))
      and e.status = 'active' and (e.subscription_status = 'active' or now() < e.trial_ends_at)
      and exists (select 1 from public.wallet_passes w where w.card_id = c.id and w.revoked_at is null)
      and not exists (select 1 from public.wallet_messages m where m.card_id = c.id and m.kind = 'anniversaire'
                      and m.created_at > now() - interval '300 days')
    limit lim
  loop
    insert into public.wallet_messages (establishment_id, card_id, kind, body, recipients)
    values (r.establishment_id, r.card_id, 'anniversaire',
            private.wallet_distinct_body(r.card_id, private.wallet_fill_all(r.birthday_text, r.reward_label, r.left_stamps,
              r.name, r.threshold, r.first_name, r.birthday_gift)), 1);
    perform private.wallet_touch_card(r.card_id);
    births := births + 1;
  end loop;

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
    limit greatest(lim - births, 0)
  loop
    continue when exists (select 1 from public.wallet_messages m where m.card_id = r.card_id and m.created_at > now() - interval '3 days');
    insert into public.wallet_messages (establishment_id, card_id, kind, body, reward_id, recipients)
    values (r.establishment_id, r.card_id, 'cadeau',
            private.wallet_distinct_body(r.card_id, private.wallet_fill(r.gift_text, r.reward_label, 0)), r.reward_id, 1);
    perform private.wallet_touch_card(r.card_id);
    gifts := gifts + 1;
  end loop;

  -- Relances après X jours sans passage.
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
    limit greatest(lim - births - gifts, 0)
  loop
    insert into public.wallet_messages (establishment_id, card_id, kind, body, recipients)
    values (r.establishment_id, r.card_id, 'relance',
            private.wallet_distinct_body(r.card_id, private.wallet_fill(r.winback_text, r.reward_label, r.left_stamps)), 1);
    perform private.wallet_touch_card(r.card_id);
    winbacks := winbacks + 1;
  end loop;

  -- Bienvenue : carte ajoutée à un Wallet depuis moins de 3 jours (et plus de 10 minutes), une seule fois.
  -- Envoyée par la tâche du matin : Apple ne notifie pas un texte présent dès l'ajout du pass.
  for r in
    select c.id as card_id, c.establishment_id, e.name, p.reward_label, p.threshold, p.threshold - c.stamp_balance as left_stamps,
           s.welcome_text
    from public.cards c
    join public.programs p on p.id = c.program_id
    join public.establishments e on e.id = c.establishment_id
    join lateral private.wallet_settings(e.id) s on true
    where c.revoked_at is null and s.welcome_enabled
      and e.status = 'active' and (e.subscription_status = 'active' or now() < e.trial_ends_at)
      and (select min(w.created_at) from public.wallet_passes w where w.card_id = c.id and w.revoked_at is null)
          between now() - interval '3 days' and now() - interval '10 minutes'
      and not exists (select 1 from public.wallet_messages m where m.card_id = c.id and m.kind = 'bienvenue')
      and not exists (select 1 from public.wallet_messages m where m.card_id = c.id and m.created_at > now() - interval '3 days')
    limit greatest(lim - births - gifts - winbacks, 0)
  loop
    insert into public.wallet_messages (establishment_id, card_id, kind, body, recipients)
    values (r.establishment_id, r.card_id, 'bienvenue',
            private.wallet_fill_all(r.welcome_text, r.reward_label, r.left_stamps, r.name, r.threshold, null, null), 1);
    perform private.wallet_touch_card(r.card_id);
    welcomes := welcomes + 1;
  end loop;

  return jsonb_build_object('cadeau', gifts, 'relance', winbacks, 'bienvenue', welcomes, 'anniversaire', births);
end $$;

-- ---------------------------------------------------------------------------
-- Notification de proximité : position du commerce écrite dans la carte Wallet (Apple « locations »,
-- Google « merchantLocations »). C'est le téléphone du client qui décide d'afficher la carte quand il
-- passe à côté : Cumul8 ne connaît jamais la position du client.
-- ---------------------------------------------------------------------------
alter table public.establishments
  add column address text check (char_length(address) between 3 and 200),
  add column latitude double precision check (latitude between -90 and 90),
  add column longitude double precision check (longitude between -180 and 180),
  add column proximity_text text check (char_length(proximity_text) between 3 and 80),
  add constraint establishments_location_check check ((latitude is null) = (longitude is null));

create or replace function public.owner_set_location(p_est uuid, p_address text, p_lat double precision, p_lng double precision, p_text text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a text := nullif(trim(coalesce(p_address, '')), '');
  t text := nullif(regexp_replace(trim(coalesce(p_text, '')), '\s+', ' ', 'g'), '');
begin
  perform private.require_owner(p_est);
  if a is null then
    update public.establishments set address = null, latitude = null, longitude = null where id = p_est;
  else
    if char_length(a) > 200 or p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180
       or (t is not null and char_length(t) not between 3 and 80) then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
    update public.establishments set address = a, latitude = p_lat, longitude = p_lng, proximity_text = t where id = p_est;
  end if;
  perform private.wallet_touch_establishment(p_est);
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'location.update', jsonb_build_object('set', a is not null));
end $$;

create or replace function private.establishment_public_json(e public.establishments)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'sector', e.sector, 'city', e.city,
    'brand_color', e.brand_color, 'accent_color', e.accent_color,
    'stamp_icon', coalesce(e.stamp_icon, e.sector), 'stamp_color', e.stamp_color, 'text_color', e.text_color,
    'show_name', e.show_name, 'design_version', e.design_version,
    'logo_v', (select (extract(epoch from i.updated_at) * 1000)::bigint from public.establishment_images i where i.establishment_id = e.id and i.kind = 'logo'),
    'banner_v', (select (extract(epoch from i.updated_at) * 1000)::bigint from public.establishment_images i where i.establishment_id = e.id and i.kind = 'banniere'),
    'review_url', e.google_review_url,
    'location', case when e.latitude is not null then jsonb_build_object(
      'latitude', e.latitude, 'longitude', e.longitude,
      'text', coalesce(e.proximity_text, 'Vous passez près de ' || e.name || ' ? Votre carte est prête.')) end,
    'accepting', private.can_stamp(e),
    'program', (select jsonb_build_object('eligible_purchase', p.eligible_purchase, 'threshold', p.threshold,
                                          'reward_label', p.reward_label, 'conditions', p.conditions)
                from public.programs p where p.establishment_id = e.id and p.is_current));
$$;

-- ---------------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------------
revoke all on function
  private.wallet_fill_all(text, text, int, text, int, text, text), private.wallet_group_cards(uuid, text),
  private.wallet_message_returned(public.wallet_messages), private.wallet_on_almost()
  from public, anon, authenticated;
revoke all on function
  public.owner_wallet_messages(uuid),
  public.owner_update_message_settings(uuid, boolean, int, text, boolean, int, text, boolean, text, boolean, text, boolean, text, text),
  public.owner_send_promo(uuid, text, text), public.owner_set_review_url(uuid, text),
  public.owner_set_location(uuid, text, double precision, double precision, text),
  public.card_profile_get(text), public.card_profile_set(text, text, int, int), public.card_profile_delete(text),
  public.wallet_run_automations(int)
  from public, anon, authenticated;
grant execute on function
  public.owner_wallet_messages(uuid),
  public.owner_update_message_settings(uuid, boolean, int, text, boolean, int, text, boolean, text, boolean, text, boolean, text, text),
  public.owner_send_promo(uuid, text, text), public.owner_set_review_url(uuid, text),
  public.owner_set_location(uuid, text, double precision, double precision, text)
  to authenticated;
grant execute on function
  public.card_profile_get(text), public.card_profile_set(text, text, int, int), public.card_profile_delete(text)
  to anon, authenticated;
grant execute on function public.wallet_run_automations(int) to service_role;
