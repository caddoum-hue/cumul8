import { NextResponse, type NextRequest } from "next/server";
import { supabasePublic } from "@/lib/supabase/server";
import { estCanal, estEtapeSite } from "@/lib/mesure";

// Compteur d'audience anonyme : reçoit { e: étape, c: canal } et incrémente un total du jour.
// Rien d'autre n'est lu ni conservé (ni adresse IP, ni navigateur, ni page d'origine).
const ROBOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|monitor/i;

export async function POST(request: NextRequest) {
  const vide = new NextResponse(null, { status: 204 });
  if (ROBOTS.test(request.headers.get("user-agent") ?? "")) return vide;
  let body: unknown;
  try { body = JSON.parse((await request.text()).slice(0, 200)); } catch { return vide; }
  const { e, c } = (body ?? {}) as { e?: unknown; c?: unknown };
  if (!estEtapeSite(e) || !estCanal(c)) return vide;
  // Un échec (ex. migration pas encore appliquée) ne doit jamais gêner le visiteur.
  const { error } = await supabasePublic().rpc("track_site_event", { p_event: e, p_canal: c });
  if (error && !/rate_limited/.test(error.message)) console.warn("[mesure]", error.message);
  return vide;
}
