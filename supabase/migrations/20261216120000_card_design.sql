-- Personnalisation de la carte par le gérant (ou un administrateur Cumul8) :
-- logo, photo du bandeau, couleurs du texte et des tampons, pictogramme des tampons, affichage du nom.
-- Les cartes Wallet déjà installées sont marquées à resynchroniser à chaque changement.

alter table public.establishments
  add column stamp_icon text check (stamp_icon in (
    'cafe', 'snack', 'boulangerie', 'barber', 'restaurant', 'autre',
    'pizza', 'glace', 'coeur', 'fleur', 'cupcake', 'the', 'couronne', 'patte')),
  add column stamp_color text check (stamp_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column text_color text check (text_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column show_name boolean not null default true,
  add column design_version int not null default 1;

-- Images à part (pas chargées avec chaque ligne d'établissement), redimensionnées par le navigateur :
-- 'logo' = PNG 600 px max (transparence conservée) ; 'banniere' = JPEG 1125 × 432 (photo du bandeau).
create table public.establishment_images (
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  kind text not null check (kind in ('logo', 'banniere')),
  data_base64 text not null check (char_length(data_base64) between 100 and 900000),
  mime text not null check (mime in ('image/png', 'image/jpeg')),
  width int not null check (width between 16 and 1200),
  height int not null check (height between 16 and 1200),
  updated_at timestamptz not null default now(),
  primary key (establishment_id, kind),
  check ((mime = 'image/png' and data_base64 ~ '^iVBORw0KGgo') or (mime = 'image/jpeg' and data_base64 ~ '^/9j/'))
);
alter table public.establishment_images enable row level security;
revoke all on public.establishment_images from anon, authenticated;

create or replace function private.require_owner_or_admin(p_est uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if private.is_admin() then return; end if;
  perform private.require_owner(p_est);
end $$;

-- Données publiques : ajout du design. `logo_v` change à chaque nouveau logo (cache des images).
create or replace function private.establishment_public_json(e public.establishments)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'sector', e.sector, 'city', e.city,
    'brand_color', e.brand_color, 'accent_color', e.accent_color,
    'stamp_icon', coalesce(e.stamp_icon, e.sector), 'stamp_color', e.stamp_color, 'text_color', e.text_color,
    'show_name', e.show_name, 'design_version', e.design_version,
    'logo_v', (select (extract(epoch from i.updated_at) * 1000)::bigint from public.establishment_images i where i.establishment_id = e.id and i.kind = 'logo'),
    'banner_v', (select (extract(epoch from i.updated_at) * 1000)::bigint from public.establishment_images i where i.establishment_id = e.id and i.kind = 'banniere'),
    'accepting', private.can_stamp(e),
    'program', (select jsonb_build_object('eligible_purchase', p.eligible_purchase, 'threshold', p.threshold,
                                          'reward_label', p.reward_label, 'conditions', p.conditions)
                from public.programs p where p.establishment_id = e.id and p.is_current));
$$;

create or replace function private.wallet_on_establishment_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.name, new.city, new.brand_color, new.accent_color, new.status, new.design_version)
     is distinct from (old.name, old.city, old.brand_color, old.accent_color, old.status, old.design_version) then
    perform private.wallet_touch_establishment(new.id);
  end if;
  return null;
end $$;

-- Lecture de l'éditeur de carte (gérant ou administrateur).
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
    'threshold_locked', exists (select 1 from public.loyalty_events where establishment_id = p_est));
end $$;

create or replace function public.card_design_update(
  p_est uuid, p_name text, p_brand_color text, p_text_color text, p_stamp_color text, p_stamp_icon text, p_show_name boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner_or_admin(p_est);
  update public.establishments set
    name = trim(p_name), brand_color = p_brand_color,
    text_color = nullif(p_text_color, ''), stamp_color = nullif(p_stamp_color, ''),
    stamp_icon = nullif(p_stamp_icon, ''), show_name = coalesce(p_show_name, true),
    design_version = design_version + 1
  where id = p_est;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'card.design', jsonb_build_object('admin', private.is_admin() and private.member_role(p_est) is distinct from 'owner'));
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- p_data null = retirer l'image.
create or replace function public.card_image_set(p_est uuid, p_kind text, p_data text, p_mime text, p_width int, p_height int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner_or_admin(p_est);
  if p_data is null then
    delete from public.establishment_images where establishment_id = p_est and kind = p_kind;
  else
    insert into public.establishment_images (establishment_id, kind, data_base64, mime, width, height, updated_at)
    values (p_est, p_kind, p_data, p_mime, p_width, p_height, clock_timestamp())
    on conflict (establishment_id, kind) do update
      set data_base64 = excluded.data_base64, mime = excluded.mime, width = excluded.width,
          height = excluded.height, updated_at = excluded.updated_at;
  end if;
  update public.establishments set design_version = design_version + 1 where id = p_est;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'card.image', jsonb_build_object('kind', p_kind, 'removed', p_data is null));
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

-- Image publique (carte web, Google Wallet). Rien pour un brouillon.
create or replace function public.card_image(p_est uuid, p_kind text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('data', i.data_base64, 'mime', i.mime, 'width', i.width, 'height', i.height, 'updated_at', i.updated_at)
  from public.establishment_images i
  join public.establishments e on e.id = i.establishment_id
  where i.establishment_id = p_est and i.kind = p_kind and e.status <> 'draft';
$$;

-- Design public pour l'image des tampons de Google Wallet (aucune donnée de carte).
create or replace function public.card_design_public(p_est uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.establishment_public_json(e) from public.establishments e
  where e.id = p_est and e.status <> 'draft';
$$;

-- Programme : le cadeau devient modifiable à tout moment (les cadeaux déjà gagnés gardent leur libellé).
-- Seul le nombre de tampons reste verrouillé après le premier tampon. Ouvert aux administrateurs.
create or replace function public.update_program(
  p_est uuid, p_eligible_purchase text, p_threshold int, p_reward_label text, p_conditions text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cur public.programs;
  new_id uuid;
  has_stamps boolean;
begin
  perform private.require_owner_or_admin(p_est);
  select * into cur from public.programs where establishment_id = p_est and is_current for update;
  select exists (select 1 from public.loyalty_events where establishment_id = p_est) into has_stamps;
  if has_stamps and cur.threshold <> p_threshold then
    raise exception 'program_locked' using errcode = 'P0001';
  end if;
  if (cur.eligible_purchase, cur.threshold, cur.reward_label, cur.conditions)
     is not distinct from (trim(p_eligible_purchase), p_threshold, trim(p_reward_label), coalesce(trim(p_conditions), '')) then
    return cur.id; -- rien n'a changé : pas de nouvelle version
  end if;
  update public.programs set is_current = false where id = cur.id;
  insert into public.programs (establishment_id, version, eligible_purchase, threshold, reward_label, conditions)
  values (p_est, cur.version + 1, trim(p_eligible_purchase), p_threshold, trim(p_reward_label), coalesce(trim(p_conditions), ''))
  returning id into new_id;
  update public.cards set program_id = new_id where establishment_id = p_est;
  insert into public.audit_log (establishment_id, actor_user_id, action, details)
  values (p_est, auth.uid(), 'program.update', jsonb_build_object('version', cur.version + 1, 'threshold', p_threshold));
  return new_id;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;

revoke all on function private.require_owner_or_admin(uuid) from public, anon, authenticated;
revoke all on function
  public.card_design_get(uuid), public.card_design_update(uuid, text, text, text, text, text, boolean),
  public.card_image_set(uuid, text, text, text, int, int), public.card_image(uuid, text), public.card_design_public(uuid)
  from public, anon, authenticated;
grant execute on function
  public.card_design_get(uuid), public.card_design_update(uuid, text, text, text, text, text, boolean),
  public.card_image_set(uuid, text, text, text, int, int)
  to authenticated;
grant execute on function public.card_image(uuid, text), public.card_design_public(uuid) to anon, authenticated, service_role;
