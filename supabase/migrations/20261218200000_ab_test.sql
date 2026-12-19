-- Test A/B de la première section de la page d'accueil, sans cookie ni identifiant.
-- Même principe que site_daily_counts : un compteur par jour, par test, par variante et par étape.
-- Rien sur le visiteur n'est lu ni conservé.

create table private.site_variant_counts (
  day date not null,
  test text not null check (test ~ '^[a-z0-9-]{2,30}$'),
  variant text not null check (variant in ('a', 'b')),
  event text not null check (event in ('visite', 'cta_apercu', 'cta_essai', 'demo', 'simulateur',
                                       'inscription_debut', 'demande_apercu', 'demande_demo')),
  n int not null default 0 check (n >= 0),
  primary key (day, test, variant, event)
);
alter table private.site_variant_counts enable row level security;

create or replace function public.track_site_variant(p_test text, p_variant text, p_event text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare d date := (now() at time zone 'Europe/Paris')::date;
begin
  if not private.rate_limit_hit('variante:' || coalesce(p_event, ''), 600, 60) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into private.site_variant_counts as s (day, test, variant, event, n) values (d, p_test, p_variant, p_event, 1)
  on conflict (day, test, variant, event) do update set n = s.n + 1;
  if p_event = 'visite' then delete from private.site_variant_counts where day < d - interval '25 months'; end if;
exception when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
end $$;
revoke all on function public.track_site_variant(text, text, text) from public, anon, authenticated;
grant execute on function public.track_site_variant(text, text, text) to anon, authenticated;

-- Admin : totaux par variante et par étape sur la période.
create or replace function public.admin_variantes(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('test', test, 'variant', variant, 'event', event, 'n', n, 'depuis', depuis))
    from (select test, variant, event, sum(n)::int as n, min(day) as depuis from private.site_variant_counts
          where day > (now() at time zone 'Europe/Paris')::date - greatest(1, least(p_days, 800))
          group by test, variant, event) t), '[]'::jsonb);
end $$;
revoke all on function public.admin_variantes(int) from public, anon;
grant execute on function public.admin_variantes(int) to authenticated;
