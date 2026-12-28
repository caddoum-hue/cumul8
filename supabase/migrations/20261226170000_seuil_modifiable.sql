-- Nombre de tampons modifiable à tout moment, même avec des cartes en cours.
-- Règle : personne ne perd de tampon ni de cadeau. Une carte qui atteint déjà le nouveau nombre
-- reçoit son cadeau tout de suite et garde les tampons en trop.

-- Un cadeau débloqué par un changement de règle n'est rattaché à aucun tampon précis.
alter table public.rewards alter column earned_event_id drop not null;

-- Transforme en cadeaux les tampons qui atteignent le seuil. La carte doit déjà être verrouillée par l'appelant.
create or replace function private.settle_card(p_card uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  c public.cards;
  prog public.programs;
  n int;
begin
  select * into c from public.cards where id = p_card and revoked_at is null for update;
  if c.id is null then return 0; end if;
  select * into prog from public.programs where id = c.program_id;
  n := c.stamp_balance / prog.threshold;
  if n = 0 then return 0; end if;
  insert into public.rewards (establishment_id, card_id, program_id, reward_label)
  select c.establishment_id, c.id, prog.id, prog.reward_label from generate_series(1, n);
  update public.cards set stamp_balance = c.stamp_balance - n * prog.threshold where id = c.id;
  return n;
end $$;
revoke all on function private.settle_card(uuid) from public, anon, authenticated;

create or replace function public.update_program(
  p_est uuid, p_eligible_purchase text, p_threshold int, p_reward_label text, p_conditions text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cur public.programs;
  new_id uuid;
  unlocked int := 0;
begin
  perform private.require_owner_or_admin(p_est);
  select * into cur from public.programs where establishment_id = p_est and is_current for update;
  if (cur.eligible_purchase, cur.threshold, cur.reward_label, cur.conditions)
     is not distinct from (trim(p_eligible_purchase), p_threshold, trim(p_reward_label), coalesce(trim(p_conditions), '')) then
    return cur.id; -- rien n'a changé : pas de nouvelle version
  end if;
  update public.programs set is_current = false where id = cur.id;
  insert into public.programs (establishment_id, version, eligible_purchase, threshold, reward_label, conditions)
  values (p_est, cur.version + 1, trim(p_eligible_purchase), p_threshold, trim(p_reward_label), coalesce(trim(p_conditions), ''))
  returning id into new_id;
  update public.cards set program_id = new_id where establishment_id = p_est;
  if p_threshold < cur.threshold then
    select coalesce(sum(private.settle_card(c.id)), 0) into unlocked
      from public.cards c where c.establishment_id = p_est and c.revoked_at is null and c.stamp_balance >= p_threshold;
  end if;
  -- La phrase d'affiche écrite automatiquement suit la règle ; une phrase personnalisée n'est jamais touchée.
  update public.establishments
     set poster_phrase = left(format('Un tampon par %s. Après %s, %s.', trim(p_eligible_purchase), p_threshold, trim(p_reward_label)), 160)
   where id = p_est
     and poster_phrase = left(format('Un tampon par %s. Après %s, %s.', cur.eligible_purchase, cur.threshold, cur.reward_label), 160);
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'program.update', jsonb_build_object('version', cur.version + 1, 'threshold', p_threshold,
          'previous_threshold', cur.threshold, 'rewards_unlocked', unlocked));
  return new_id;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- L'éditeur reçoit la répartition des cartes en cours ({"tampons": nombre de cartes}) pour annoncer
-- l'effet d'un changement avant l'enregistrement. Remplace l'ancien verrou « threshold_locked ».
create or replace function public.card_design_get(p_est uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.establishments;
begin
  perform private.require_owner_or_admin(p_est);
  select * into e from public.establishments where id = p_est;
  if e.id is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  return private.establishment_public_json(e) || jsonb_build_object(
    'status', e.status,
    'stamp_icon_raw', e.stamp_icon,
    'is_owner', private.member_role(p_est) is not distinct from 'owner',
    'balances', (select coalesce(jsonb_object_agg(b.stamp_balance, b.n), '{}'::jsonb)
                 from (select stamp_balance, count(*) as n from public.cards
                       where establishment_id = p_est and revoked_at is null and stamp_balance > 0
                       group by stamp_balance) b));
end $$;

-- Annulation motivée d'un tampon par le gérant : écriture compensatoire.
-- Si le solde du cycle est à 0, le dernier cadeau encore disponible est annulé ;
-- son ancien seuil fait foi si la règle a changé depuis ;
-- si tous les cadeaux concernés ont déjà été utilisés, l'annulation est refusée.
create or replace function public.owner_reverse_stamp(p_est uuid, p_event_id bigint, p_reason text, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  ev public.loyalty_events;
  c public.cards;
  rev_id bigint;
  r_id uuid;
  r_threshold int;
begin
  perform private.require_owner(p_est);
  if coalesce(trim(p_reason), '') = '' then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into e from public.establishments where id = p_est;
  select * into ev from public.loyalty_events where id = p_event_id and establishment_id = p_est;
  if ev.id is null or ev.kind <> 'stamp' then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into c from public.cards where id = ev.card_id for update;

  if exists (select 1 from public.loyalty_events where establishment_id = p_est and idempotency_key = p_idempotency_key) then
    if exists (select 1 from public.loyalty_events where establishment_id = p_est and idempotency_key = p_idempotency_key
               and reverses_event_id = p_event_id) then
      return private.staff_card_json(c, e) || jsonb_build_object('replayed', true);
    end if;
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.loyalty_events where reverses_event_id = p_event_id) then
    raise exception 'already_reversed' using errcode = 'P0001';
  end if;

  insert into public.loyalty_events (establishment_id, card_id, program_id, kind, delta, actor_user_id,
                                     idempotency_key, reverses_event_id, reason)
  values (p_est, c.id, c.program_id, 'stamp_reversal', -1, auth.uid(), p_idempotency_key, p_event_id, trim(p_reason))
  returning id into rev_id;

  if c.stamp_balance > 0 then
    c.stamp_balance := c.stamp_balance - 1;
  else
    select r.id, p.threshold into r_id, r_threshold
      from public.rewards r join public.programs p on p.id = r.program_id
     where r.card_id = c.id and r.status = 'available' order by r.created_at desc limit 1 for update of r;
    if r_id is null then raise exception 'reward_already_used' using errcode = 'P0001'; end if;
    update public.rewards set status = 'cancelled', cancelled_at = now(), cancel_event_id = rev_id where id = r_id;
    c.stamp_balance := r_threshold - 1; -- le nombre de tampons que ce cadeau avait coûté, moins celui annulé
  end if;
  update public.cards set stamp_balance = c.stamp_balance where id = c.id;
  if r_id is not null then
    perform private.settle_card(c.id); -- si le nombre de tampons a baissé depuis
    select * into c from public.cards where id = c.id;
  end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'stamp.reverse',
          jsonb_build_object('event', p_event_id, 'reversal', rev_id, 'reason', trim(p_reason), 'cancelled_reward', r_id));
  return private.staff_card_json(c, e) || jsonb_build_object('replayed', false, 'cancelled_reward_id', r_id);
end $$;
