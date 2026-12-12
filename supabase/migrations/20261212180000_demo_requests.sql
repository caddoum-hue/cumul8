-- Demandes de démo depuis la landing. Non attribuées : elles iront à Admin pour distribution (tranche 3).
create table public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  business_name text not null check (char_length(business_name) between 2 and 120),
  contact_name text not null check (char_length(contact_name) between 2 and 80),
  contact text not null check (char_length(contact) between 5 and 120), -- email ou téléphone professionnel
  sector text check (char_length(sector) <= 40),
  message text check (char_length(message) <= 600),
  status text not null default 'new' check (status in ('new', 'assigned', 'done', 'rejected')),
  assigned_to uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.demo_requests enable row level security;
revoke all on public.demo_requests from anon, authenticated;
-- Lecture réservée aux administrateurs de la plateforme.
grant select on public.demo_requests to authenticated;
create policy demo_requests_admin_read on public.demo_requests for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_platform_admin));

create or replace function public.submit_demo_request(p_business text, p_name text, p_contact text, p_sector text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.rate_limit_hit('demo_request', 50, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.demo_requests (business_name, contact_name, contact, sector, message)
  values (trim(p_business), trim(p_name), trim(p_contact), nullif(trim(p_sector), ''), nullif(trim(p_message), ''));
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;
revoke all on function public.submit_demo_request(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_demo_request(text, text, text, text, text) to anon, authenticated;
