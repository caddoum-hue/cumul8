import { NextResponse, type NextRequest } from "next/server";
import { supabasePublic } from "@/lib/supabase/server";
import { TEST_ACCROCHE, estCanal, estEtapeSite, estEtapeVariante, estVariante } from "@/lib/mesure";

// Compteur d'audience anonyme : reçoit { e: étape, c: canal, v?: variante du test A/B } et incrémente des totaux du jour.
// Rien d'autre n'est lu ni conservé (ni adresse IP, ni navigateur, ni page d'origine).
const ROBOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|monitor/i;

export async function POST(request: NextRequest) {
  const vide = new NextResponse(null, { status: 204 });
  if (ROBOTS.test(request.headers.get("user-agent") ?? "")) return vide;
  let body: unknown;
  try { body = JSON.parse((await request.text()).slice(0, 200)); } catch { return vide; }
  const { e, c, v } = (body ?? {}) as { e?: unknown; c?: unknown; v?: unknown };
  if (!estCanal(c)) return vide;
  const sb = supabasePublic();
  // Un échec (ex. migration pas encore appliquée) ne doit jamais gêner le visiteur.
  const journal = (r: { error: { message: string } | null }) => {
    if (r.error && !/rate_limited/.test(r.error.message)) console.warn("[mesure]", r.error.message);
  };
  if (estEtapeSite(e)) journal(await sb.rpc("track_site_event", { p_event: e, p_canal: c }));
  if (TEST_ACCROCHE.actif && estVariante(v) && estEtapeVariante(e)) {
    journal(await sb.rpc("track_site_variant", { p_test: TEST_ACCROCHE.id, p_variant: v, p_event: e }));
  }
  return vide;
}
