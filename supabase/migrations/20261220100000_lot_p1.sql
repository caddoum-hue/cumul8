-- Cumul8 : lot P1 de l'étude mission B.
--  * Tableau « Aujourd'hui » : la journée comparée à un jour habituel, et les actions utiles.
--  * Espace Clients : liste des cartes (sans donnée personnelle), groupes, fiche.
--  * Messages programmés : une promo peut partir un jour choisi, le matin (tâche quotidienne).

-- ---------------------------------------------------------------------------
-- Groupes : même définition pour l'espace Clients (toutes les cartes) et les messages (cartes Wallet).
-- ---------------------------------------------------------------------------
create or replace function private.est_group_cards(p_est uuid, p_group text, p_wallet_only boolean)
returns table (card_id uuid) language sql stable security definer set search_path = '' as $$
  select c.id from public.cards c
  join public.programs p on p.id = c.program_id
  where c.establishment_id = p_est and c.revoked_at is null
    and (not p_wallet_only or exists (select 1 from public.wallet_passes w where w.card_id = c.id and w.revoked_at is null))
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

create or replace function private.wallet_group_cards(p_est uuid, p_group text)
returns table (card_id uuid) language sql stable security definer set search_path = '' as $$
  select g.card_id from private.est_group_cards(p_est, p_group, true) g;
$$;

-- ---------------------------------------------------------------------------
-- Aujourd'hui
-- ---------------------------------------------------------------------------
create or replace function public.owner_today(p_est uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  e public.establishments;
  now_paris timestamp := now() at time zone 'Europe/Paris';
  today date := now_paris::date;
  tod time := now_paris::time;
  weeks int;
  usual numeric;
  usual_day numeric;
begin
  perform private.require_owner(p_est);
  select * into e from public.establishments where id = p_est;
  -- Jour habituel : même jour de la semaine, sur les 8 dernières semaines depuis l'activation.
  weeks := least(8, greatest(0, floor((today - coalesce((e.trial_started_at at time zone 'Europe/Paris')::date, today)) / 7)::int));
  if weeks > 0 then
    select count(*) filter (where (le.created_at at time zone 'Europe/Paris')::time <= tod)::numeric / weeks,
           count(*)::numeric / weeks
      into usual, usual_day
    from public.loyalty_events le
    where le.establishment_id = p_est and le.kind = 'stamp'
      and (le.created_at at time zone 'Europe/Paris')::date in (select today - 7 * i from generate_series(1, weeks) i);
  end if;
  return jsonb_build_object(
    'date', today,
    'stamps', (select count(*) from public.loyalty_events le where le.establishment_id = p_est and le.kind = 'stamp'
               and (le.created_at at time zone 'Europe/Paris')::date = today),
    'usual_so_far', round(usual, 1),
    'usual_day', round(usual_day, 1),
    'weeks', weeks,
    'new_cards', (select count(*) from public.cards c where c.establishment_id = p_est and (c.created_at at time zone 'Europe/Paris')::date = today),
    'rewards_earned', (select count(*) from public.rewards r where r.establishment_id = p_est and r.status <> 'cancelled'
                       and (r.created_at at time zone 'Europe/Paris')::date = today),
    'rewards_redeemed', (select count(*) from public.rewards r where r.establishment_id = p_est and r.status = 'redeemed'
                         and (r.redeemed_at at time zone 'Europe/Paris')::date = today),
    'actions', jsonb_build_object(
      'proches_wallet', (select count(*) from private.est_group_cards(p_est, 'proches', true)),
      'absents_wallet', (select count(*) from private.est_group_cards(p_est, 'absents', true)),
      'cadeaux_oublies', (select count(*) from public.rewards r join public.cards c on c.id = r.card_id and c.revoked_at is null
                          where r.establishment_id = p_est and r.status = 'available' and r.created_at < now() - interval '7 days'),
      'wallet_total', (select count(distinct card_id) from public.wallet_passes where establishment_id = p_est and revoked_at is null),
      'cards_total', (select count(*) from public.cards where establishment_id = p_est and revoked_at is null),
      'anniversaires', (select count(*) from public.card_profiles cp join public.cards c on c.id = cp.card_id and c.revoked_at is null
                        where cp.establishment_id = p_est and cp.birth_month = extract(month from today) and cp.birth_day = extract(day from today))));
end $$;

-- ---------------------------------------------------------------------------
-- Espace Clients : cartes, jamais de prénom ni d'anniversaire (réservés au message d'anniversaire).
-- ---------------------------------------------------------------------------
create or replace function public.owner_clients(p_est uuid, p_group text default 'all', p_offset int default 0, p_limit int default 50)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  g text := coalesce(p_group, 'all');
begin
  perform private.require_owner(p_est);
  if g not in ('all', 'nouveaux', 'reguliers', 'absents', 'proches', 'cadeau') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  return jsonb_build_object(
    'groups', (select jsonb_object_agg(x, (select count(*) from private.est_group_cards(p_est, x, false)))
               from unnest(array['all', 'nouveaux', 'reguliers', 'absents', 'proches', 'cadeau']) x),
    'total', (select count(*) from private.est_group_cards(p_est, g, false)),
    'rows', coalesce((select jsonb_agg(r order by r->>'last_activity' desc) from (
      select jsonb_build_object(
        'card_id', c.id,
        'card_ref', upper(left(replace(c.id::text, '-', ''), 6)),
        'created_at', c.created_at,
        'last_stamp_at', c.last_stamp_at,
        'last_activity', coalesce(c.last_stamp_at, c.created_at),
        'stamp_balance', c.stamp_balance,
        'threshold', p.threshold,
        'visits_30d', (select count(*) from public.loyalty_events le where le.card_id = c.id and le.kind = 'stamp' and le.created_at > now() - interval '30 days'),
        'stamps_total', (select count(*) from public.loyalty_events le where le.card_id = c.id and le.kind = 'stamp'),
        'rewards_available', (select count(*) from public.rewards rw where rw.card_id = c.id and rw.status = 'available'),
        'rewards_redeemed', (select count(*) from public.rewards rw where rw.card_id = c.id and rw.status = 'redeemed'),
        'wallet', exists (select 1 from public.wallet_passes w where w.card_id = c.id and w.revoked_at is null)) r
      from private.est_group_cards(p_est, g, false) gc
      join public.cards c on c.id = gc.card_id
      join public.programs p on p.id = c.program_id
      order by coalesce(c.last_stamp_at, c.created_at) desc
      offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 50), 1), 200)) s), '[]'::jsonb));
end $$;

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
    'events', coalesce((select jsonb_agg(jsonb_build_object('kind', le.kind, 'created_at', le.created_at, 'reason', le.reason) order by le.id desc)
                        from (select * from public.loyalty_events where card_id = c.id order by id desc limit 50) le), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('kind', m.kind, 'body', m.body, 'created_at', m.created_at) order by m.created_at desc)
                          from (select * from public.wallet_messages where card_id = c.id order by created_at desc limit 20) m), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- Messages programmés : partent le matin du jour choisi (9 h, heure de Paris, puis tâche de 10 h).
-- ---------------------------------------------------------------------------
alter table public.wallet_messages
  add column scheduled_for timestamptz,
  add column released_at timestamptz,
  add constraint wallet_messages_schedule_check check (scheduled_for is null or kind = 'promo');
create index wallet_messages_to_release on public.wallet_messages (scheduled_for) where scheduled_for is not null and released_at is null;

-- Un message programmé n'existe pour les cartes qu'une fois parti.
create or replace function private.wallet_card_message(p_card uuid, p_est uuid, p_since timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'kind', m.kind, 'body', m.body, 'created_at', coalesce(m.released_at, m.created_at))
  from public.wallet_messages m
  where m.establishment_id = p_est
    and (m.scheduled_for is null or m.released_at is not null)
    and (m.card_id = p_card
         or (m.card_id is null and coalesce(m.released_at, m.created_at) >= p_since
             and (m.audience = 'all'
                  or exists (select 1 from public.wallet_message_targets t where t.message_id = m.id and t.card_id = p_card))))
  order by coalesce(m.released_at, m.created_at) desc
  limit 1;
$$;

create or replace function private.wallet_message_returned(m public.wallet_messages)
returns int language sql stable security definer set search_path = '' as $$
  select count(distinct le.card_id)::int
  from public.loyalty_events le
  where (m.scheduled_for is null or m.released_at is not null)
    and le.establishment_id = m.establishment_id and le.kind = 'stamp'
    and le.created_at > coalesce(m.released_at, m.created_at) and le.created_at <= coalesce(m.released_at, m.created_at) + interval '7 days'
    and case
      when m.card_id is not null then le.card_id = m.card_id
      when m.audience <> 'all' then exists (select 1 from public.wallet_message_targets t where t.message_id = m.id and t.card_id = le.card_id)
      else exists (select 1 from public.wallet_passes w where w.card_id = le.card_id and w.created_at <= coalesce(m.released_at, m.created_at))
    end;
$$;

-- Quota autour d'un instant : pas d'autre promo à moins de 24 h, et au plus 2 autres dans les 7 jours qui précèdent.
create or replace function private.wallet_promo_quota_at(p_est uuid, p_at timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  with m as (
    select coalesce(scheduled_for, created_at) as at from public.wallet_messages
    where establishment_id = p_est and kind = 'promo' and (scheduled_for is null or released_at is not null or scheduled_for > now() - interval '1 day')
      and coalesce(scheduled_for, created_at) > p_at - interval '7 days' and coalesce(scheduled_for, created_at) < p_at + interval '24 hours')
  select jsonb_build_object(
    'near', count(*) filter (where at > p_at - interval '24 hours'),
    'week', count(*) filter (where at <= p_at),
    'blocked', count(*) filter (where at > p_at - interval '24 hours') >= 1 or count(*) filter (where at <= p_at) >= 3)
  from m;
$$;

drop function public.owner_send_promo(uuid, text, text);
create or replace function public.owner_send_promo(p_est uuid, p_body text, p_audience text default 'all', p_date date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  q jsonb;
  b text := regexp_replace(trim(coalesce(p_body, '')), '\s+', ' ', 'g');
  a text := coalesce(p_audience, 'all');
  n int;
  mid uuid;
  at timestamptz;
  today date := (now() at time zone 'Europe/Paris')::date;
begin
  perform private.require_owner(p_est);
  if char_length(b) not between 3 and 140
     or a not in ('all', 'nouveaux', 'reguliers', 'absents', 'proches', 'cadeau')
     or (p_date is not null and (p_date <= today or p_date > today + 30)) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  select * into e from public.establishments where id = p_est for update;
  if e.status <> 'active' or not (e.subscription_status = 'active' or (e.trial_ends_at is not null and now() < e.trial_ends_at)) then
    raise exception 'establishment_inactive' using errcode = 'P0001';
  end if;
  at := case when p_date is null then null else (p_date + time '09:00') at time zone 'Europe/Paris' end;
  if at is null then
    q := private.wallet_promo_quota(p_est);
    if (q->>'next_at') is not null then
      return jsonb_build_object('error', 'message_quota', 'next_at', q->>'next_at');
    end if;
    -- Une promo programmée dans moins de 24 h compte aussi.
    if (private.wallet_promo_quota_at(p_est, now())->>'near')::int > 0 then
      return jsonb_build_object('error', 'message_quota_scheduled');
    end if;
  elsif (private.wallet_promo_quota_at(p_est, at)->>'blocked')::boolean then
    return jsonb_build_object('error', 'message_quota_scheduled');
  end if;
  if exists (select 1 from public.wallet_messages where establishment_id = p_est and kind = 'promo'
             and lower(body) = lower(b) and created_at > now() - interval '30 days') then
    return jsonb_build_object('error', 'message_duplicate');
  end if;
  select count(*) into n from private.wallet_group_cards(p_est, a);
  if at is null and n = 0 then
    return jsonb_build_object('error', case when a = 'all' then 'no_wallet_recipients' else 'no_group_recipients' end);
  end if;
  insert into public.wallet_messages (establishment_id, kind, body, recipients, created_by, audience, scheduled_for)
  values (p_est, 'promo', b, case when at is null then n else 0 end, auth.uid(), a, at) returning id into mid;
  if at is null then
    perform private.wallet_release_now(mid);
  end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'wallet.promo', jsonb_build_object('recipients', n, 'length', char_length(b), 'audience', a, 'scheduled_for', at));
  return jsonb_build_object('recipients', n, 'scheduled_for', at);
end $$;

-- Départ d'une promo : destinataires figés (groupe du moment), cartes marquées à mettre à jour.
create or replace function private.wallet_release_now(p_message uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  m public.wallet_messages;
  n int := 0;
begin
  select * into m from public.wallet_messages where id = p_message for update;
  if m.id is null or m.kind <> 'promo' then return 0; end if;
  if m.audience = 'all' then
    select count(*) into n from private.wallet_group_cards(m.establishment_id, 'all');
    perform private.wallet_touch_establishment(m.establishment_id);
  else
    insert into public.wallet_message_targets (message_id, card_id)
    select m.id, g.card_id from private.wallet_group_cards(m.establishment_id, m.audience) g
    on conflict do nothing;
    select count(*) into n from public.wallet_message_targets t where t.message_id = m.id;
    update public.wallet_passes
       set updated_at = clock_timestamp(), sync_pending = true, sync_attempts = 0, last_sync_error = null
     where revoked_at is null and card_id in (select t.card_id from public.wallet_message_targets t where t.message_id = m.id);
  end if;
  update public.wallet_messages set recipients = n, released_at = case when scheduled_for is null then null else now() end where id = m.id;
  return n;
end $$;

-- Tâche du matin (service_role) : fait partir les promos programmées arrivées à échéance.
create or replace function public.wallet_release_scheduled()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r record;
  sent int := 0;
  skipped int := 0;
begin
  for r in
    select m.id, e.status, e.subscription_status, e.trial_ends_at from public.wallet_messages m
    join public.establishments e on e.id = m.establishment_id
    where m.scheduled_for is not null and m.released_at is null and m.scheduled_for <= now()
    order by m.scheduled_for limit 1000
  loop
    if r.status = 'active' and (r.subscription_status = 'active' or now() < r.trial_ends_at) then
      perform private.wallet_release_now(r.id);
      sent := sent + 1;
    else
      -- Établissement inactif le jour J : la promo est close sans envoi.
      update public.wallet_messages set released_at = now(), recipients = 0 where id = r.id;
      skipped := skipped + 1;
    end if;
  end loop;
  return jsonb_build_object('sent', sent, 'skipped', skipped);
end $$;

create or replace function public.owner_cancel_scheduled(p_est uuid, p_message uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  delete from public.wallet_messages
   where id = p_message and establishment_id = p_est and kind = 'promo' and scheduled_for is not null and released_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'wallet.promo_cancel', jsonb_build_object('message', p_message));
end $$;

-- Quotas « maintenant » : seulement les promos parties (les programmées sont vérifiées à part).
create or replace function private.wallet_promo_quota(p_est uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'last_24h', count(*) filter (where at > now() - interval '24 hours'),
    'last_7d', count(*),
    'next_at', case
      when count(*) filter (where at > now() - interval '24 hours') >= 1 then max(at) + interval '24 hours'
      when count(*) >= 3 then min(at) + interval '7 days'
      else null end)
  from (select coalesce(released_at, created_at) as at from public.wallet_messages
        where establishment_id = p_est and kind = 'promo' and (scheduled_for is null or released_at is not null)
          and coalesce(released_at, created_at) > now() - interval '7 days') m;
$$;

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
    'impact_auto', (select jsonb_build_object(
        'sent', count(*),
        'returned', coalesce(sum(case when private.wallet_message_returned(m) > 0 then 1 else 0 end), 0))
      from public.wallet_messages m
      where m.establishment_id = p_est and m.kind <> 'promo'
        and m.created_at <= now() - interval '7 days' and m.created_at > now() - interval '37 days'),
    'scheduled', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'audience', m.audience, 'scheduled_for', m.scheduled_for) order by m.scheduled_for)
      from public.wallet_messages m where m.establishment_id = p_est and m.scheduled_for is not null and m.released_at is null), '[]'::jsonb),
    'promos', coalesce((select jsonb_agg(jsonb_build_object(
        'body', m.body, 'created_at', coalesce(m.released_at, m.created_at), 'recipients', m.recipients, 'audience', m.audience,
        'returned', private.wallet_message_returned(m), 'scheduled', m.scheduled_for is not null,
        'window_done', coalesce(m.released_at, m.created_at) <= now() - interval '7 days') order by coalesce(m.released_at, m.created_at) desc)
      from (select * from public.wallet_messages where establishment_id = p_est and kind = 'promo'
              and (scheduled_for is null or released_at is not null)
            order by coalesce(released_at, created_at) desc limit 10) m), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------------
revoke all on function
  private.est_group_cards(uuid, text, boolean), private.wallet_promo_quota_at(uuid, timestamptz), private.wallet_release_now(uuid)
  from public, anon, authenticated;
revoke all on function
  public.owner_today(uuid), public.owner_clients(uuid, text, int, int), public.owner_client_detail(uuid, uuid),
  public.owner_send_promo(uuid, text, text, date), public.owner_cancel_scheduled(uuid, uuid), public.wallet_release_scheduled()
  from public, anon, authenticated;
grant execute on function
  public.owner_today(uuid), public.owner_clients(uuid, text, int, int), public.owner_client_detail(uuid, uuid),
  public.owner_send_promo(uuid, text, text, date), public.owner_cancel_scheduled(uuid, uuid)
  to authenticated;
grant execute on function public.wallet_release_scheduled() to service_role;
