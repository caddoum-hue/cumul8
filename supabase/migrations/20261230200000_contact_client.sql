-- Email et téléphone facultatifs du client, visibles et exportables par le gérant (décision de Kader du 30/12).
-- L'accord pour recevoir des offres est séparé et jamais coché d'avance : sans lui, le gérant ne peut pas faire de promotion par email ou SMS.
alter table public.card_profiles
  add column email text check (char_length(email) <= 254),
  add column phone text check (phone ~ '^\+?[0-9]{8,15}$'),
  add column contact_optin_at timestamptz;
comment on column public.card_profiles.contact_optin_at is
  'Date à laquelle le client a accepté de recevoir les offres du commerce par email ou téléphone. NULL : pas d''accord.';

-- « prénom ou anniversaire » devient « au moins une information ».
do $$
declare k text;
begin
  select conname into strict k from pg_constraint
  where conrelid = 'public.card_profiles'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%first_name IS NOT NULL%birth_day IS NOT NULL%';
  execute format('alter table public.card_profiles drop constraint %I', k);
end $$;
alter table public.card_profiles add constraint card_profiles_non_vide
  check (first_name is not null or birth_day is not null or email is not null or phone is not null);

create or replace function public.card_profile_get(p_access_secret text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  c public.cards;
begin
  c := private.card_by_access(p_access_secret);
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  return (select jsonb_build_object('first_name', p.first_name, 'birth_day', p.birth_day, 'birth_month', p.birth_month,
                                    'email', p.email, 'phone', p.phone, 'optin', p.contact_optin_at is not null)
          from public.card_profiles p where p.card_id = c.id);
end $$;

-- Nouveaux paramètres avec valeur par défaut : le site déjà en ligne continue d'appeler la fonction avec les anciens.
drop function public.card_profile_set(text, text, int, int, boolean);
create or replace function public.card_profile_set(p_access_secret text, p_first_name text, p_day int, p_month int, p_share boolean default false,
  p_email text default null, p_phone text default null, p_optin boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
  n text := nullif(regexp_replace(trim(coalesce(p_first_name, '')), '\s+', ' ', 'g'), '');
  m text := nullif(lower(trim(coalesce(p_email, ''))), '');
  -- Espaces, points, tirets et parenthèses retirés ; « +33 (0)6… » et « 0033 6… » ramenés à « 06… ».
  t text := nullif(regexp_replace(regexp_replace(coalesce(p_phone, ''), '[[:space:]().-]', '', 'g'), '^(\+|00)330?([1-9][0-9]{8})$', '0\2'), '');
  o timestamptz;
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
     or (m is not null and (char_length(m) > 254 or m !~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$'))
     or (t is not null and t !~ '^\+?[0-9]{8,15}$')
     or (n is null and p_day is null and m is null and t is null) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if coalesce(p_optin, false) and (m is not null or t is not null) then o := now(); end if;
  insert into public.card_profiles as cp (card_id, establishment_id, first_name, birth_day, birth_month, first_name_shared_at, email, phone, contact_optin_at)
  values (c.id, c.establishment_id, n, p_day, p_month, case when p_share and n is not null then now() end, m, t, o)
  on conflict (card_id) do update set first_name = excluded.first_name, birth_day = excluded.birth_day,
    birth_month = excluded.birth_month,
    first_name_shared_at = excluded.first_name_shared_at, email = excluded.email, phone = excluded.phone,
    contact_optin_at = excluded.contact_optin_at, updated_at = now();
  return jsonb_build_object('first_name', n, 'birth_day', p_day, 'birth_month', p_month, 'email', m, 'phone', t, 'optin', o is not null);
end $$;
revoke all on function public.card_profile_set(text, text, int, int, boolean, text, text, boolean) from public, anon, authenticated;
grant execute on function public.card_profile_set(text, text, int, int, boolean, text, text, boolean) to anon, authenticated;

-- Export du gérant : ce que ses clients ont choisi de partager. Jamais l'anniversaire.
create or replace function public.owner_export_contacts(p_est uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  return coalesce((select jsonb_object_agg(cp.card_id, jsonb_build_object(
      'first_name', case when cp.first_name_shared_at is not null then cp.first_name end,
      'email', cp.email, 'phone', cp.phone, 'optin', cp.contact_optin_at is not null))
    from public.card_profiles cp where cp.establishment_id = p_est), '{}'::jsonb);
end $$;
revoke all on function public.owner_export_contacts(uuid) from public, anon;
grant execute on function public.owner_export_contacts(uuid) to authenticated;

-- Fiche client : reprise à l'identique de 20261227200000, avec les coordonnées partagées.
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
    'contact', (select jsonb_build_object('email', cp.email, 'phone', cp.phone, 'optin', cp.contact_optin_at is not null)
                from public.card_profiles cp where cp.card_id = c.id and (cp.email is not null or cp.phone is not null)),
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
