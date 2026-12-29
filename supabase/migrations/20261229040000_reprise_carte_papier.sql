-- « Garde tes tampons » : reprise, au comptoir, des tampons qu'un client avait sur sa carte papier.
--  * Un seul mouvement 'paper_import' porte tous les tampons repris (delta = leur nombre).
--    Ce n'est pas un passage : il ne compte ni dans les statistiques, ni dans le délai entre deux tampons.
--  * Une seule reprise par carte client, de 1 à (seuil - 1) tampons : une carte papier pleine se règle
--    en remettant le cadeau. Si le client avait déjà des tampons Cumul8, le total peut débloquer un cadeau.
--  * Possible pour le gérant, ses employés et la tablette du comptoir ; désactivable par le gérant.
--  * Une erreur s'annule (gérant, motif obligatoire) ; la reprise redevient alors possible.

alter table public.establishments add column paper_import_enabled boolean not null default true;

alter table public.loyalty_events drop constraint loyalty_events_kind_check;
alter table public.loyalty_events add constraint loyalty_events_kind_check
  check (kind in ('stamp', 'stamp_reversal', 'reward_redeemed', 'paper_import', 'paper_import_reversal'));
alter table public.loyalty_events drop constraint loyalty_events_check;
alter table public.loyalty_events add constraint loyalty_events_check
  check ((kind = 'stamp' and delta = 1 and reverses_event_id is null)
      or (kind = 'stamp_reversal' and delta = -1 and reverses_event_id is not null and reason is not null)
      or (kind = 'reward_redeemed' and delta = 0 and reverses_event_id is null)
      or (kind = 'paper_import' and delta between 1 and 49 and reverses_event_id is null)
      or (kind = 'paper_import_reversal' and delta between -49 and -1 and reverses_event_id is not null and reason is not null));

create or replace function private.paper_imported(p_card uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.loyalty_events i where i.card_id = p_card and i.kind = 'paper_import'
                 and not exists (select 1 from public.loyalty_events r where r.reverses_event_id = i.id));
$$;

-- Identique à la version précédente, plus « can_import_paper ».
create or replace function private.staff_card_json(c public.cards, e public.establishments)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.card_state_json(c) || jsonb_build_object(
    'card_id', c.id,
    'can_stamp', private.can_stamp(e),
    'can_import_paper', e.paper_import_enabled and private.can_stamp(e) and not private.paper_imported(c.id),
    'cooldown_remaining_seconds',
      greatest(0, ceil(extract(epoch from (c.last_stamp_at + make_interval(secs => e.scan_cooldown_seconds) - now()))))::int);
$$;

create or replace function private.paper_import_core(p_est uuid, p_card_id uuid, p_count int, p_idempotency_key uuid, p_actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.establishments;
  c public.cards;
  prog public.programs;
  existing public.loyalty_events;
  ev_id bigint;
  earned uuid;
begin
  select * into e from public.establishments where id = p_est;
  select * into c from public.cards where id = p_card_id and establishment_id = p_est and revoked_at is null for update;
  if c.id is null then raise exception 'card_not_found' using errcode = 'P0001'; end if;

  -- Rejeu idempotent, comme pour un tampon.
  select * into existing from public.loyalty_events
   where establishment_id = p_est and idempotency_key = p_idempotency_key;
  if existing.id is not null then
    if existing.kind <> 'paper_import' or existing.card_id <> p_card_id or existing.delta is distinct from p_count then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
    return private.staff_card_json(c, e) || jsonb_build_object(
      'replayed', true, 'event_id', existing.id,
      'reward_earned', exists (select 1 from public.rewards where earned_event_id = existing.id));
  end if;

  if not private.can_stamp(e) then raise exception 'establishment_inactive' using errcode = 'P0001'; end if;
  if not e.paper_import_enabled then raise exception 'paper_import_disabled' using errcode = 'P0001'; end if;
  if private.paper_imported(c.id) then raise exception 'paper_already_imported' using errcode = 'P0001'; end if;
  select * into prog from public.programs where id = c.program_id;
  if p_count is null or p_count < 1 or p_count >= prog.threshold then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  insert into public.loyalty_events (establishment_id, card_id, program_id, kind, delta, actor_user_id, idempotency_key)
  values (p_est, c.id, c.program_id, 'paper_import', p_count, p_actor, p_idempotency_key)
  returning id into ev_id;
  c.stamp_balance := c.stamp_balance + p_count;
  if c.stamp_balance >= prog.threshold then
    insert into public.rewards (establishment_id, card_id, program_id, reward_label, earned_event_id)
    values (p_est, c.id, prog.id, prog.reward_label, ev_id) returning id into earned;
    c.stamp_balance := c.stamp_balance - prog.threshold; -- le surplus est conservé
  end if;
  -- last_stamp_at ne bouge pas : l'achat du jour peut être tamponné tout de suite après.
  -- Pas de notification « plus qu'un tampon » : le client est au comptoir et va souvent recevoir ce tampon.
  perform set_config('cumul8.reprise_papier', '1', true);
  update public.cards set stamp_balance = c.stamp_balance where id = c.id;
  perform set_config('cumul8.reprise_papier', '', true);

  return private.staff_card_json(c, e) || jsonb_build_object(
    'replayed', false, 'event_id', ev_id, 'reward_earned', earned is not null);
end $$;

drop trigger wallet_almost on public.cards;
create trigger wallet_almost after update of stamp_balance on public.cards
  for each row when (coalesce(current_setting('cumul8.reprise_papier', true), '') <> '1')
  execute function private.wallet_on_almost();

create or replace function public.staff_import_paper(p_est uuid, p_card_id uuid, p_count int, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_est);
  return private.paper_import_core(p_est, p_card_id, p_count, p_idempotency_key, auth.uid());
end $$;

create or replace function public.counter_import_paper(p_token text, p_pin text, p_card_id uuid, p_count int, p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.counter_devices;
  s public.counter_staff;
  r jsonb;
begin
  d := private.counter_device(p_token);
  s := private.counter_staff_for(d, p_pin);
  if s.id is null then return jsonb_build_object('error', 'counter_pin_invalid'); end if;
  r := private.paper_import_core(d.establishment_id, p_card_id, p_count, p_idempotency_key, d.created_by);
  insert into public.counter_actions (event_id, establishment_id, staff_id, device_id)
  values ((r->>'event_id')::bigint, d.establishment_id, s.id, d.id) on conflict (event_id) do nothing;
  return r || jsonb_build_object('staff_label', s.label);
end $$;

-- Annulation d'une reprise par le gérant. Si les tampons repris ont servi à débloquer un cadeau encore
-- disponible, ce cadeau est annulé ; s'il a déjà été utilisé, l'annulation est refusée.
create or replace function public.owner_reverse_paper_import(p_est uuid, p_event_id bigint, p_reason text, p_idempotency_key uuid)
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
  if ev.id is null or ev.kind <> 'paper_import' then raise exception 'not_found' using errcode = 'P0001'; end if;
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
  values (p_est, c.id, c.program_id, 'paper_import_reversal', -ev.delta, auth.uid(), p_idempotency_key, p_event_id, trim(p_reason))
  returning id into rev_id;

  c.stamp_balance := c.stamp_balance - ev.delta;
  if c.stamp_balance < 0 then
    select r.id, p.threshold into r_id, r_threshold
      from public.rewards r join public.programs p on p.id = r.program_id
     where r.card_id = c.id and r.status = 'available' order by r.created_at desc limit 1 for update of r;
    if r_id is null or c.stamp_balance + r_threshold < 0 then
      raise exception 'reward_already_used' using errcode = 'P0001';
    end if;
    update public.rewards set status = 'cancelled', cancelled_at = now(), cancel_event_id = rev_id where id = r_id;
    c.stamp_balance := c.stamp_balance + r_threshold;
  end if;
  update public.cards set stamp_balance = c.stamp_balance where id = c.id;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'paper_import.reverse',
          jsonb_build_object('event', p_event_id, 'reversal', rev_id, 'reason', trim(p_reason), 'cancelled_reward', r_id));
  return private.staff_card_json(c, e) || jsonb_build_object('replayed', false, 'cancelled_reward_id', r_id);
end $$;

create or replace function public.owner_set_paper_import(p_est uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner(p_est);
  if p_enabled is null then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  update public.establishments set paper_import_enabled = p_enabled where id = p_est;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'paper_import.setting', jsonb_build_object('enabled', p_enabled));
end $$;

-- Fiche client : identique à la version précédente, plus le nombre de tampons de chaque mouvement.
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
    'events', coalesce((select jsonb_agg(jsonb_build_object('kind', le.kind, 'delta', le.delta, 'created_at', le.created_at, 'reason', le.reason,
                          'by', (select s.label from public.counter_actions a join public.counter_staff s on s.id = a.staff_id where a.event_id = le.id))
                          order by le.id desc)
                        from (select * from public.loyalty_events where card_id = c.id order by id desc limit 50) le), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('kind', m.kind, 'body', m.body, 'created_at', m.created_at) order by m.created_at desc)
                          from (select * from public.wallet_messages where card_id = c.id order by created_at desc limit 20) m), '[]'::jsonb));
end $$;

revoke all on function
  private.paper_imported(uuid), private.staff_card_json(public.cards, public.establishments),
  private.paper_import_core(uuid, uuid, int, uuid, uuid)
  from public, anon, authenticated;
revoke all on function
  public.staff_import_paper(uuid, uuid, int, uuid), public.counter_import_paper(text, text, uuid, int, uuid),
  public.owner_reverse_paper_import(uuid, bigint, text, uuid), public.owner_set_paper_import(uuid, boolean)
  from public, anon, authenticated;
grant execute on function
  public.staff_import_paper(uuid, uuid, int, uuid), public.owner_reverse_paper_import(uuid, bigint, text, uuid),
  public.owner_set_paper_import(uuid, boolean) to authenticated;
grant execute on function public.counter_import_paper(text, text, uuid, int, uuid) to anon, authenticated;
