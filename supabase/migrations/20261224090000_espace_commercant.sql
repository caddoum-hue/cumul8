-- Refonte de l'espace commerçant (23/12/2026) : chiffres du tableau de bord et repère « kit téléchargé ».
-- Ajouts uniquement : une table et deux fonctions. Aucune donnée existante n'est modifiée.

create table private.espace_reperes (
  establishment_id uuid primary key references public.establishments(id) on delete cascade,
  kit_at timestamptz not null default now()
);
alter table private.espace_reperes enable row level security;

-- Le gérant a imprimé son affiche ou téléchargé son QR code (première fois seulement).
create or replace function public.owner_mark_kit(p_est uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  insert into private.espace_reperes (establishment_id) values (p_est) on conflict (establishment_id) do nothing;
end $$;

-- Tableau de bord d'accueil. Dates à l'heure de Paris, tampons annulés exclus, cartes remplacées exclues du total.
-- « Client revenu » = carte tamponnée au moins deux jours différents. Aucun chiffre d'affaires déduit.
create or replace function public.owner_home(p_est uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tz constant text := 'Europe/Paris';
  today date := (now() at time zone tz)::date;
  res jsonb;
begin
  perform private.require_owner(p_est);
  with st as (
    select ev.card_id, ev.created_at, (ev.created_at at time zone tz)::date as d
    from public.loyalty_events ev
    where ev.establishment_id = p_est and ev.kind = 'stamp'
      and not exists (select 1 from public.loyalty_events r where r.reverses_event_id = ev.id)
  ),
  jours as (
    select card_id, d, min(created_at) as t, row_number() over (partition by card_id order by d) as rang
    from st group by card_id, d
  ),
  ca as (
    select id, created_at, (created_at at time zone tz)::date as d, row_number() over (order by created_at, id) as rang
    from public.cards where establishment_id = p_est and revoked_at is null
  ),
  rw as (
    select status, redeemed_at, (redeemed_at at time zone tz)::date as d
    from public.rewards where establishment_id = p_est
  )
  select jsonb_build_object(
    'clients', (select count(*) from ca),
    'clients_7j', (select count(*) from ca where d > today - 7),
    'clients_7j_avant', (select count(*) from ca where d > today - 14 and d <= today - 7),
    'passages', (select count(*) from st),
    'passages_7j', (select count(*) from st where d > today - 7),
    'passages_7j_avant', (select count(*) from st where d > today - 14 and d <= today - 7),
    'revenus', (select count(*) from jours j join ca on ca.id = j.card_id where j.rang = 2),
    'cadeaux_remis', (select count(*) from rw where status = 'redeemed'),
    'cadeaux_remis_7j', (select count(*) from rw where status = 'redeemed' and d > today - 7),
    'cadeaux_attente', (select count(*) from rw where status = 'available'),
    'kit_at', (select kit_at from private.espace_reperes where establishment_id = p_est),
    'jalons', jsonb_build_object(
      'clients', coalesce((select jsonb_object_agg(rang, created_at) from ca where rang in (1, 10, 25, 50, 100, 250, 500, 1000)), '{}'::jsonb),
      'premier_retour', (select min(t) from jours where rang = 2),
      'premier_cadeau', (select min(redeemed_at) from rw where status = 'redeemed')),
    'serie', (select jsonb_agg(jsonb_build_object('d', j.d,
        'passages', (select count(*) from st where st.d = j.d),
        'clients', (select count(*) from ca where ca.d = j.d)) order by j.d)
      from (select today - i as d from generate_series(0, 29) i) j)
  ) into res;
  return res;
end $$;

revoke all on function public.owner_home(uuid), public.owner_mark_kit(uuid) from public, anon, authenticated;
grant execute on function public.owner_home(uuid), public.owner_mark_kit(uuid) to authenticated;
