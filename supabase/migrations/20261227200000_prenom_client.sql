-- Prénom facultatif demandé juste après la création de la carte, visible par le gérant (décision de Kader du 27/12).
-- Un prénom donné avant cette date l'a été pour le seul message d'anniversaire : il reste caché au gérant.
alter table public.card_profiles add column first_name_shared_at timestamptz;
comment on column public.card_profiles.first_name_shared_at is
  'Date à laquelle le client a accepté que le commerce voie son prénom. NULL : prénom jamais montré au gérant.';

-- p_share a une valeur par défaut : le site déjà en ligne continue d'appeler la fonction avec 4 paramètres.
drop function public.card_profile_set(text, text, int, int);
create or replace function public.card_profile_set(p_access_secret text, p_first_name text, p_day int, p_month int, p_share boolean default false)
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
  insert into public.card_profiles as cp (card_id, establishment_id, first_name, birth_day, birth_month, first_name_shared_at)
  values (c.id, c.establishment_id, n, p_day, p_month, case when p_share and n is not null then now() end)
  on conflict (card_id) do update set first_name = excluded.first_name, birth_day = excluded.birth_day,
    birth_month = excluded.birth_month,
    first_name_shared_at = excluded.first_name_shared_at, updated_at = now();
  return jsonb_build_object('first_name', n, 'birth_day', p_day, 'birth_month', p_month);
end $$;
revoke all on function public.card_profile_set(text, text, int, int, boolean) from public, anon, authenticated;
grant execute on function public.card_profile_set(text, text, int, int, boolean) to anon, authenticated;

-- Espace Clients : prénom partagé uniquement, jamais l'anniversaire.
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
        'first_name', (select cp.first_name from public.card_profiles cp where cp.card_id = c.id and cp.first_name_shared_at is not null),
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
    'first_name', (select cp.first_name from public.card_profiles cp where cp.card_id = c.id and cp.first_name_shared_at is not null),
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
