-- Relance de démarrage (23/12/2026) : un seul email par compte gérant, 2 jours après la confirmation de l'adresse,
-- s'il n'a pas créé son commerce, pas activé son programme ou pas encore donné de tampon.

create table private.onboarding_emails (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kind text not null check (kind in ('creer', 'activer', 'tampon')),
  sent_at timestamptz not null default now()
);

-- Comptes à relancer aujourd'hui (dates à l'heure de Paris). Rattrapage jusqu'à 5 jours si la tâche planifiée a manqué un passage ;
-- les comptes plus anciens ne reçoivent rien. Jamais un employé (invité ou en poste), un commercial, un admin,
-- ni un gérant qui a déjà donné un tampon dans l'un de ses commerces.
create or replace function public.service_onboarding_emails_due()
returns table (user_id uuid, email text, first_name text, kind text, establishment_id uuid, name text)
language sql stable security definer set search_path = '' as $$
  with comptes as (
    select u.id, u.email::text as email, p.display_name
    from auth.users u
    left join public.profiles p on p.id = u.id
    where u.email is not null and u.email_confirmed_at is not null
      and (now() at time zone 'Europe/Paris')::date - (u.email_confirmed_at at time zone 'Europe/Paris')::date between 2 and 5
      and not coalesce(p.is_platform_admin, false)
      and not exists (select 1 from public.platform_roles r where r.user_id = u.id and r.revoked_at is null)
      and not exists (select 1 from public.memberships m where m.user_id = u.id and m.role <> 'owner')
      and not exists (select 1 from public.invitations i where lower(i.email) = lower(u.email::text) and i.revoked_at is null)
      and not exists (select 1 from private.onboarding_emails o where o.user_id = u.id)
  )
  select c.id, c.email, c.display_name,
    case when e.id is null then 'creer' when e.status = 'draft' then 'activer' else 'tampon' end,
    e.id, e.name
  from comptes c
  left join lateral (
    select x.id, x.name, x.status
    from public.memberships m join public.establishments x on x.id = m.establishment_id
    where m.user_id = c.id and m.role = 'owner' and m.revoked_at is null and x.status in ('draft', 'active') and not x.is_demo
    order by (x.status = 'active') desc, x.created_at desc
    limit 1
  ) e on true
  where not exists (
      select 1 from public.memberships m join public.loyalty_events l on l.establishment_id = m.establishment_id
      where m.user_id = c.id and m.role = 'owner' and l.kind = 'stamp')
    -- Commerce désactivé, de démo, ou accès retiré : ce n'est pas un compte « jamais démarré ».
    and (e.id is not null or not exists (select 1 from public.memberships m where m.user_id = c.id));
$$;

-- Réserve l'envoi avant d'appeler le service d'email : renvoie false si un autre passage l'a déjà fait.
create or replace function public.service_onboarding_email_claim(p_user uuid, p_kind text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into private.onboarding_emails (user_id, kind) values (p_user, p_kind) on conflict do nothing;
  get diagnostics n = row_count;
  return n = 1;
end $$;

-- En cas d'échec d'envoi : on libère pour réessayer au prochain passage.
create or replace function public.service_onboarding_email_release(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  delete from private.onboarding_emails where user_id = p_user;
$$;

revoke all on function public.service_onboarding_emails_due(), public.service_onboarding_email_claim(uuid, text),
  public.service_onboarding_email_release(uuid) from public, anon, authenticated;
grant execute on function public.service_onboarding_emails_due(), public.service_onboarding_email_claim(uuid, text),
  public.service_onboarding_email_release(uuid) to service_role;
