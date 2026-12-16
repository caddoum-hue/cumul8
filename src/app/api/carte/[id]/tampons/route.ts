import { NextResponse } from "next/server";
import { supabasePublic } from "@/lib/supabase/server";
import { resolveDesign } from "@/lib/carte/design";
import { loadImage } from "@/lib/carte/images";
import { renderStrip } from "@/lib/carte/visuels";
import type { PublicEstablishment } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Bandeau des tampons de la carte Google Wallet (« heroImage »). Aucune donnée de carte :
// seulement l'apparence du commerce et le nombre de tampons passé dans l'adresse.
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const q = new URL(request.url).searchParams;
  const n = Number(q.get("n"));
  const t = Number(q.get("t"));
  if (!UUID.test(id) || !Number.isInteger(n) || !Number.isInteger(t) || t < 2 || t > 50 || n < 0 || n > t) {
    return new NextResponse(null, { status: 404 });
  }
  const { data } = await supabasePublic().rpc("card_design_public", { p_est: id });
  const e = data as PublicEstablishment | null;
  if (!e) return new NextResponse(null, { status: 404 });
  const banner = e.banner_v ? await loadImage(id, "banniere", e.banner_v) : null;
  const body = await renderStrip({ design: resolveDesign(e), count: n, threshold: t, banner: banner?.dataUrl ?? null }, 1032, 336);
  return new NextResponse(new Uint8Array(body), {
    headers: { "content-type": "image/png", "cache-control": q.get("v") ? "public, max-age=604800" : "public, max-age=300" },
  });
}
