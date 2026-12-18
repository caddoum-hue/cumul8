import type { SupabaseClient } from "@supabase/supabase-js";

export type Filters = { q?: string; secteur?: string; quartier?: string; ville?: string; statut?: string; potentiel?: string; tournee?: string; canal?: string; commercial?: string };
export const FILTER_KEYS = ["q", "secteur", "quartier", "ville", "statut", "potentiel", "tournee", "canal", "commercial"] as const;

export function readFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const out: Filters = {};
  for (const k of FILTER_KEYS) {
    const v = sp[k];
    const s = (Array.isArray(v) ? v[0] : v)?.trim();
    if (s) out[k] = s.slice(0, 80);
  }
  return out;
}

const like = (s: string) => `%${s.replace(/[%_\\,()]/g, " ")}%`;

/** Applique les filtres à une requête sur prospects. Par défaut : les dossiers du commercial connecté. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyFilters(query: any, f: Filters, me: string, isAdmin: boolean) {
  let q = query;
  if (!isAdmin || f.commercial !== "tous") q = q.eq("assigned_to", isAdmin && f.commercial && f.commercial !== "moi" ? f.commercial : me);
  if (f.secteur) q = q.eq("sector", f.secteur);
  if (f.quartier) q = q.ilike("district", like(f.quartier));
  if (f.ville) q = q.ilike("city", like(f.ville));
  if (f.statut === "ouverts") q = q.not("stage", "in", "(perdu,ne_plus_contacter)");
  else if (f.statut) q = q.eq("stage", f.statut);
  if (f.potentiel) q = q.eq("potential", f.potentiel);
  if (f.tournee) q = q.eq("route", f.tournee);
  if (f.canal) q = q.eq("source", f.canal);
  if (f.q) q = q.or(`business_name.ilike.${like(f.q)},address.ilike.${like(f.q)},notes.ilike.${like(f.q)}`);
  return q;
}

/** Valeurs distinctes (quartiers, tournées) pour les listes de filtres. */
export async function distinctValues(sb: SupabaseClient, me: string, isAdmin: boolean) {
  let q = sb.from("prospects").select("district, route, city").limit(5000);
  if (!isAdmin) q = q.eq("assigned_to", me);
  const { data } = await q;
  const uniq = (k: "district" | "route" | "city") => [...new Set((data ?? []).map((r) => r[k]).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "fr"));
  return { districts: uniq("district"), routes: uniq("route"), cities: uniq("city") };
}
