-- Refus de prospection au registre (RNE) : reste affiché sur la fiche, ne bloque plus les DM et emails (décision du 23/12/2026).
-- Seul changement par rapport à 20261223090000 : le contrôle « rne_locked » est retiré. L'opposition directe d'un commerce
-- (« Ne plus contacter ») et le délai de 3 jours entre deux contacts restent bloquants.
create or replace function public.sales_lead_status(
  p_prospect uuid, p_status text, p_kind text, p_note text, p_variant text, p_follow_on date, p_force boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cur public.prospects := private.own_prospect(p_prospect);
  lead public.prospect_leads;
  target text := private.lead_stage(p_status);
  outbound boolean := coalesce(p_kind, '') in ('dm', 'email', 'appel', 'visite');
begin
  if target is null then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into lead from public.prospect_leads where prospect_id = p_prospect for update;
  if p_status = 'ne_plus_contacter' then
    if coalesce(trim(p_note), '') <> '' and cur.opposed_at is null then
      insert into public.prospect_history (prospect_id, actor_user_id, action, details)
      values (p_prospect, auth.uid(), 'interaction', jsonb_build_object('kind', 'reponse', 'summary', left(trim(p_note), 1000)));
    end if;
    perform public.sales_save_prospect(p_prospect, (to_jsonb(cur) || '{"do_not_contact": true}'::jsonb) - 'establishment_id');
    return;
  end if;
  if cur.opposed_at is not null then raise exception 'prospect_opposed' using errcode = 'P0001'; end if;
  if p_status = 'client_payant' and not private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if outbound then
    if lead.last_contact_at > now() - interval '3 days' and not coalesce(p_force, false) then
      raise exception 'recently_contacted' using errcode = 'P0001';
    end if;
  end if;
  -- Le statut est posé avant l'étape : le déclencheur voit qu'ils concordent et n'y touche pas.
  update public.prospect_leads set status = p_status, updated_at = now() where prospect_id = p_prospect;
  if coalesce(p_kind, '') <> '' then
    perform public.sales_log_interaction(p_prospect, p_kind, coalesce(p_note, ''), '', coalesce(p_variant, ''));
  end if;
  -- Une étape plus fine du CRM (maquette envoyée, premier tampon…) qui correspond déjà au statut n'est pas ramenée en arrière.
  if cur.stage <> target and (p_kind in ('dm', 'email') or private.lead_status(cur.stage, cur.source) <> p_status) then
    update public.prospects set stage = target, updated_at = now(),
      source = case when furthest_rank < private.stage_rank('contacte') then
        case p_kind when 'dm' then 'dm_instagram' when 'email' then 'cold_email' when 'visite' then 'terrain' else source end else source end,
      lost_reason = case when target = 'perdu' then coalesce(lost_reason, 'pas_interesse') end,
      furthest_rank = greatest(furthest_rank, coalesce(private.stage_rank(target), 0)),
      attribution_locked_at = coalesce(attribution_locked_at, case when private.stage_rank(target) >= private.stage_rank('essai_active') then now() end)
    where id = p_prospect;
  end if;
  if lead.status is distinct from p_status then
    insert into public.prospect_history (prospect_id, actor_user_id, action, details)
    values (p_prospect, auth.uid(), 'status', jsonb_build_object('from', lead.status, 'to', p_status));
  end if;
  -- Une réponse, un refus ou une nouvelle date remplacent les relances automatiques encore ouvertes.
  if p_kind = 'reponse' or p_follow_on is not null or p_status in ('non_interesse', 'client_payant') then
    update public.prospect_tasks set done_at = now() where prospect_id = p_prospect and done_at is null and kind = 'relance';
  end if;
  if p_follow_on is not null then
    perform public.sales_add_task(p_prospect, 'relance', 'Relancer', p_follow_on);
  end if;
end $$;
