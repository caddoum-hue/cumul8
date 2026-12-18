-- Générateur de démonstrations commerciales (Cumul8 Sales).
-- Une démo est une maquette de carte de fidélité préparée par un commercial pour un prospect.
-- Elle est volontairement séparée de la production : aucune ligne dans establishments, programs,
-- cards ou loyalty_events, aucun compte commerçant créé. Les tampons et le cadeau sont simulés
-- dans le navigateur du prospect. Lien privé (jeton aléatoire), non indexé, révocable et expirant.

create table public.sales_demos (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default private.random_token(18),
  business_name text not null check (char_length(business_name) between 2 and 80),
  template text not null check (template in (
    'snack', 'pizzeria', 'barbier', 'coffee', 'boulangerie', 'onglerie', 'lavage', 'bubbletea',
    'coiffeur', 'restaurant', 'autre')),
  city text check (char_length(city) <= 80),
  brand_color text not null check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  text_color text check (text_color ~ '^#[0-9A-Fa-f]{6}$'),
  stamp_color text check (stamp_color ~ '^#[0-9A-Fa-f]{6}$'),
  stamp_icon text not null check (stamp_icon in (
    'cafe', 'snack', 'boulangerie', 'barber', 'restaurant', 'autre',
    'pizza', 'glace', 'coeur', 'fleur', 'cupcake', 'the', 'couronne', 'patte')),
  show_name boolean not null default true,
  eligible_purchase text not null check (char_length(eligible_purchase) between 2 and 120),
  threshold int not null check (threshold between 3 and 20),
  reward_label text not null check (char_length(reward_label) between 2 and 120),
  conditions text check (char_length(conditions) <= 600),
  -- Logo : uniquement s'il a été fourni ou autorisé par le commerce (case cochée par le commercial).
  logo_base64 text check (char_length(logo_base64) between 100 and 600000 and logo_base64 ~ '^iVBORw0KGgo'),
  logo_width int check (logo_width between 16 and 1200),
  logo_height int check (logo_height between 16 and 1200),
  logo_authorized_at timestamptz,
  prospect_id uuid references public.prospects(id) on delete set null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days',
  revoked_at timestamptz,
  views int not null default 0,
  last_viewed_at timestamptz,
  check ((logo_base64 is null) = (logo_authorized_at is null))
);
create index sales_demos_owner_idx on public.sales_demos (created_by, created_at desc);
alter table public.sales_demos enable row level security;
revoke all on public.sales_demos from anon, authenticated;
-- Lecture directe : le commercial voit ses démos, l'administrateur toutes. Écritures par fonctions uniquement.
grant select on public.sales_demos to authenticated;
create policy sales_demos_read on public.sales_demos for select to authenticated
  using ((created_by = (select auth.uid()) and private.is_sales()) or private.is_admin());

-- Création ou modification (p_id nul = création). Un commercial ne modifie que ses démos.
-- p_logo : null = inchangé ; '' = retirer ; sinon PNG base64 (avec p_logo_authorized obligatoire).
create or replace function public.sales_demo_save(
  p_id uuid, p_business text, p_template text, p_city text, p_brand_color text, p_text_color text,
  p_stamp_color text, p_stamp_icon text, p_show_name boolean, p_eligible text, p_threshold int,
  p_reward text, p_conditions text, p_prospect uuid,
  p_logo text, p_logo_width int, p_logo_height int, p_logo_authorized boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cur public.sales_demos;
  did uuid;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_logo is not null and p_logo <> '' and not coalesce(p_logo_authorized, false) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  -- Le prospect rattaché doit appartenir au commercial (ou l'appelant est administrateur).
  if p_prospect is not null and not exists (
    select 1 from public.prospects p where p.id = p_prospect and (p.assigned_to = uid or private.is_admin())) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into public.sales_demos (business_name, template, city, brand_color, text_color, stamp_color, stamp_icon,
      show_name, eligible_purchase, threshold, reward_label, conditions, prospect_id, created_by,
      logo_base64, logo_width, logo_height, logo_authorized_at)
    values (trim(p_business), p_template, nullif(trim(p_city), ''), upper(p_brand_color), upper(nullif(p_text_color, '')),
      upper(nullif(p_stamp_color, '')), p_stamp_icon, coalesce(p_show_name, true), trim(p_eligible), p_threshold,
      trim(p_reward), nullif(trim(p_conditions), ''), p_prospect, uid,
      nullif(p_logo, ''), case when nullif(p_logo, '') is not null then p_logo_width end,
      case when nullif(p_logo, '') is not null then p_logo_height end,
      case when nullif(p_logo, '') is not null then now() end)
    returning id into did;
  else
    select * into cur from public.sales_demos where id = p_id for update;
    if cur.id is null or (cur.created_by <> uid and not private.is_admin()) then
      raise exception 'not_found' using errcode = 'P0001';
    end if;
    update public.sales_demos set
      business_name = trim(p_business), template = p_template, city = nullif(trim(p_city), ''),
      brand_color = upper(p_brand_color), text_color = upper(nullif(p_text_color, '')),
      stamp_color = upper(nullif(p_stamp_color, '')), stamp_icon = p_stamp_icon, show_name = coalesce(p_show_name, true),
      eligible_purchase = trim(p_eligible), threshold = p_threshold, reward_label = trim(p_reward),
      conditions = nullif(trim(p_conditions), ''), prospect_id = p_prospect, updated_at = now(),
      logo_base64 = case when p_logo is null then logo_base64 else nullif(p_logo, '') end,
      logo_width = case when p_logo is null then logo_width when p_logo = '' then null else p_logo_width end,
      logo_height = case when p_logo is null then logo_height when p_logo = '' then null else p_logo_height end,
      logo_authorized_at = case when p_logo is null then logo_authorized_at when p_logo = '' then null else now() end
    where id = p_id;
    did := p_id;
  end if;
  return (select jsonb_build_object('id', d.id, 'token', d.token) from public.sales_demos d where d.id = did);
exception when check_violation or not_null_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- Révocation (définitive) ou prolongation de 90 jours d'une démo du commercial.
create or replace function public.sales_demo_set_status(p_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare cur public.sales_demos;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not (private.is_sales() or private.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into cur from public.sales_demos where id = p_id for update;
  if cur.id is null or (cur.created_by <> auth.uid() and not private.is_admin()) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p_action = 'revoke' then
    update public.sales_demos set revoked_at = coalesce(revoked_at, now()), updated_at = now() where id = p_id;
  elsif p_action = 'extend' and cur.revoked_at is null then
    update public.sales_demos set expires_at = now() + interval '90 days', updated_at = now() where id = p_id;
  else
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
end $$;

-- Lecture publique par lien privé. Null si le lien est inconnu, révoqué ou expiré.
-- Ne renvoie jamais le commercial, le prospect ni le compteur de vues.
create or replace function public.demo_public(p_token text, p_count_view boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d public.sales_demos;
begin
  if p_token is null or char_length(p_token) < 16 or char_length(p_token) > 64 then return null; end if;
  select * into d from public.sales_demos where token = p_token and revoked_at is null and expires_at > now();
  if d.id is null then return null; end if;
  if p_count_view then
    update public.sales_demos set views = views + 1, last_viewed_at = now() where id = d.id;
  end if;
  return jsonb_build_object(
    'token', d.token, 'business_name', d.business_name, 'template', d.template, 'city', d.city,
    'brand_color', d.brand_color, 'text_color', d.text_color, 'stamp_color', d.stamp_color,
    'stamp_icon', d.stamp_icon, 'show_name', d.show_name, 'eligible_purchase', d.eligible_purchase,
    'threshold', d.threshold, 'reward_label', d.reward_label, 'conditions', d.conditions,
    'logo_base64', d.logo_base64, 'logo_width', d.logo_width, 'logo_height', d.logo_height,
    'expires_at', d.expires_at);
end $$;

revoke all on function public.sales_demo_save(uuid, text, text, text, text, text, text, text, boolean, text, int, text, text, uuid, text, int, int, boolean),
  public.sales_demo_set_status(uuid, text), public.demo_public(text, boolean) from public, anon, authenticated;
grant execute on function public.sales_demo_save(uuid, text, text, text, text, text, text, text, boolean, text, int, text, text, uuid, text, int, int, boolean),
  public.sales_demo_set_status(uuid, text) to authenticated;
grant execute on function public.demo_public(text, boolean) to anon, authenticated;
