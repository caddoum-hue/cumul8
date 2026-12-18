-- Mesure des sources d'acquisition, sans cookie ni identifiant de visiteur.
-- 1. Compteurs quotidiens anonymes (étape × canal) pour le site public.
-- 2. Canal déclaré par le gérant à l'inscription (« Comment avez-vous connu Cumul8 ? »), copié dans son profil.
-- 3. Tableau de bord Admin : entonnoir par canal, calculé à partir des données réelles du service.

-- ---------------------------------------------------------------------------
-- 1. Compteurs anonymes
-- ---------------------------------------------------------------------------
create table private.site_daily_counts (
  day date not null,
  event text not null check (event in ('visite', 'demo', 'simulateur', 'inscription_debut', 'demande_demo')),
  canal text not null check (canal in ('instagram', 'instagram_dm', 'tiktok', 'email', 'terrain', 'commercial', 'partenaire',
                                       'seo', 'bouche_a_oreille', 'autre_site', 'direct', 'autre')),
  n int not null default 0 check (n >= 0),
  primary key (day, event, canal)
);
alter table private.site_daily_counts enable row level security; -- lu et écrit seulement par les fonctions ci-dessous

-- Seule porte d'écriture. Plafond global par étape pour limiter le gonflage artificiel des chiffres
-- (aucune donnée sur l'appelant n'est utilisée ni conservée).
create or replace function public.track_site_event(p_event text, p_canal text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare d date := (now() at time zone 'Europe/Paris')::date;
begin
  if not private.rate_limit_hit('mesure:' || coalesce(p_event, ''), 600, 60) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into private.site_daily_counts as s (day, event, canal, n) values (d, p_event, p_canal, 1)
  on conflict (day, event, canal) do update set n = s.n + 1;
  -- Conservation : 25 mois au plus (politique de confidentialité).
  if p_event = 'visite' then delete from private.site_daily_counts where day < d - interval '25 months'; end if;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;
revoke all on function public.track_site_event(text, text) from public, anon, authenticated;
grant execute on function public.track_site_event(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Canal déclaré à l'inscription
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column acq_canal text check (acq_canal in ('instagram', 'instagram_dm', 'tiktok', 'email', 'terrain', 'commercial',
                                                 'partenaire', 'seo', 'bouche_a_oreille', 'autre')),
  add column acq_code text check (acq_code ~ '^[A-Z0-9][A-Z0-9-]{1,23}$'),
  add column acq_campagne text check (acq_campagne ~ '^[a-z0-9][a-z0-9._-]{0,39}$');
-- Les colonnes ne sont pas modifiables par l'utilisateur (seul display_name l'est, cf. core).

create or replace function private.acq_valeurs(meta jsonb, out canal text, out code text, out campagne text)
language sql immutable set search_path = '' as $$
  select
    case when meta->>'acq_canal' in ('instagram', 'instagram_dm', 'tiktok', 'email', 'terrain', 'commercial',
                                     'partenaire', 'seo', 'bouche_a_oreille', 'autre') then meta->>'acq_canal' end,
    case when meta->>'acq_canal' in ('commercial', 'partenaire') and upper(meta->>'acq_code') ~ '^[A-Z0-9][A-Z0-9-]{1,23}$'
         then upper(meta->>'acq_code') end,
    case when lower(meta->>'acq_campagne') ~ '^[a-z0-9][a-z0-9._-]{0,39}$' then lower(meta->>'acq_campagne') end;
$$;

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare a record;
begin
  select * into a from private.acq_valeurs(coalesce(new.raw_user_meta_data, '{}'::jsonb));
  insert into public.profiles (id, display_name, acq_canal, acq_code, acq_campagne)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 80), a.canal, a.code, a.campagne);
  return new;
end $$;

-- Rattrapage : comptes créés avec le nouveau formulaire avant l'application de cette migration.
update public.profiles p set acq_canal = a.canal, acq_code = a.code, acq_campagne = a.campagne
from auth.users u, lateral private.acq_valeurs(coalesce(u.raw_user_meta_data, '{}'::jsonb)) a
where u.id = p.id and p.acq_canal is null and a.canal is not null;

-- ---------------------------------------------------------------------------
-- 3. Tableau de bord Admin
-- ---------------------------------------------------------------------------
-- Site : totaux des compteurs sur la période. Comptes : cohorte des gérants inscrits sur la période
-- (hors administrateurs, commerciaux, employés invités et établissements de démonstration),
-- avec les étapes franchies à ce jour.
create or replace function public.admin_acquisition(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  depuis timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 730)));
begin
  perform private.require_admin();
  return jsonb_build_object(
    'depuis', depuis,
    'site', coalesce((
      select jsonb_agg(jsonb_build_object('canal', canal, 'event', event, 'n', total))
      from (select canal, event, sum(n)::int total from private.site_daily_counts
            where day >= (depuis at time zone 'Europe/Paris')::date group by canal, event) s), '[]'::jsonb),
    'comptes', coalesce((
      with gerants as (
        select p.id, coalesce(p.acq_canal, 'non_renseigne') canal, p.acq_code code, u.email_confirmed_at
        from public.profiles p join auth.users u on u.id = p.id
        where u.created_at >= depuis and not p.is_platform_admin
          and not exists (select 1 from public.platform_roles r where r.user_id = p.id and r.revoked_at is null)
          and not exists (select 1 from public.memberships m where m.user_id = p.id and m.role = 'staff')
      ), etab as (
        select g.id gid, e.id eid, e.status, e.trial_started_at
        from gerants g join public.establishments e on e.created_by = g.id and not e.is_demo
      ), par_gerant as (
        select g.id, g.canal, g.code,
          g.email_confirmed_at is not null as email_confirme,
          exists (select 1 from etab x where x.gid = g.id and x.trial_started_at is not null) as programme_active,
          exists (select 1 from etab x join public.cards c on c.establishment_id = x.eid where x.gid = g.id) as premiere_carte,
          exists (select 1 from etab x join public.loyalty_events l on l.establishment_id = x.eid
                  where x.gid = g.id and l.kind = 'stamp') as premier_tampon,
          coalesce((select max(cnt) from (select count(*) cnt from etab x join public.cards c on c.establishment_id = x.eid
                    where x.gid = g.id group by x.eid) t), 0) >= 10 as dix_cartes,
          exists (select 1 from etab x join public.rewards r on r.establishment_id = x.eid where x.gid = g.id) as premier_cadeau,
          exists (select 1 from etab x join public.billing_payments b on b.establishment_id = x.eid
                  where x.gid = g.id and b.amount_paid_cents > b.amount_refunded_cents) as payant
        from gerants g
      )
      select jsonb_agg(jsonb_build_object(
        'canal', canal, 'comptes', comptes, 'email_confirme', email_confirme, 'programme_active', programme_active,
        'premiere_carte', premiere_carte, 'premier_tampon', premier_tampon, 'dix_cartes', dix_cartes,
        'premier_cadeau', premier_cadeau, 'payant', payant, 'codes', codes))
      from (
        select canal, count(*)::int comptes,
          count(*) filter (where email_confirme)::int email_confirme,
          count(*) filter (where programme_active)::int programme_active,
          count(*) filter (where premiere_carte)::int premiere_carte,
          count(*) filter (where premier_tampon)::int premier_tampon,
          count(*) filter (where dix_cartes)::int dix_cartes,
          count(*) filter (where premier_cadeau)::int premier_cadeau,
          count(*) filter (where payant)::int payant,
          coalesce(jsonb_object_agg(code, n) filter (where code is not null), '{}'::jsonb) codes
        from (select pg.*, count(*) over (partition by canal, code) n from par_gerant pg) z
        group by canal
      ) agg), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_acquisition(int) from public, anon;
grant execute on function public.admin_acquisition(int) to authenticated;
