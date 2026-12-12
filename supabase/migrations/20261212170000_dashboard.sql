-- Tableau de bord gérant. Dates locales Europe/Paris. Aucun chiffre d'affaires déduit des tampons.
-- Une « visite » = un jour local avec au moins un tampon non annulé.

create or replace function public.owner_dashboard(p_est uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tz constant text := 'Europe/Paris';
  res jsonb;
begin
  perform private.require_owner(p_est);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 731 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  with valid_stamps as (
    select ev.card_id, (ev.created_at at time zone tz)::date as d
    from public.loyalty_events ev
    where ev.establishment_id = p_est and ev.kind = 'stamp'
      and not exists (select 1 from public.loyalty_events r where r.reverses_event_id = ev.id)
  ),
  first_visit as (
    select card_id, min(d) as d1 from valid_stamps group by card_id
  ),
  cohort as (
    -- Cartes dont la première visite est dans la période ET qui ont 30 jours complets d'observation.
    select f.card_id, f.d1 from first_visit f
    where f.d1 between p_from and p_to
      and f.d1 + 30 <= (now() at time zone tz)::date
  ),
  cohort_returned as (
    select c.card_id from cohort c
    where exists (select 1 from valid_stamps v where v.card_id = c.card_id and v.d > c.d1 and v.d <= c.d1 + 30)
  )
  select jsonb_build_object(
    'from', p_from, 'to', p_to,
    'cards_created', (select count(*) from public.cards c where c.establishment_id = p_est
                       and (c.created_at at time zone tz)::date between p_from and p_to),
    'first_validations', (select count(*) from first_visit where d1 between p_from and p_to),
    'returning_cards', (select count(distinct v.card_id) from valid_stamps v join first_visit f using (card_id)
                         where v.d between p_from and p_to and v.d > f.d1),
    'stamps_given', (select count(*) from public.loyalty_events where establishment_id = p_est and kind = 'stamp'
                      and (created_at at time zone tz)::date between p_from and p_to),
    'stamps_reversed', (select count(*) from public.loyalty_events where establishment_id = p_est and kind = 'stamp_reversal'
                         and (created_at at time zone tz)::date between p_from and p_to),
    'rewards_earned', (select count(*) from public.rewards where establishment_id = p_est and status <> 'cancelled'
                        and (created_at at time zone tz)::date between p_from and p_to),
    'rewards_redeemed', (select count(*) from public.rewards where establishment_id = p_est and status = 'redeemed'
                          and (redeemed_at at time zone tz)::date between p_from and p_to),
    'second_visit_cohort', (select count(*) from cohort),
    'second_visit_returned', (select count(*) from cohort_returned),
    'second_visit_rate', case when (select count(*) from cohort) = 0 then null
                              else round((select count(*) from cohort_returned)::numeric / (select count(*) from cohort), 4) end
  ) into res;
  return res;
end $$;

revoke all on function public.owner_dashboard(uuid, date, date) from public, anon, authenticated;
grant execute on function public.owner_dashboard(uuid, date, date) to authenticated;
