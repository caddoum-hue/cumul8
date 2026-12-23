import QRCode from "qrcode";
import { SITE_URL } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** QR public du commerce, seul, en grand (1200 px avec marge blanche) : pour un menu, une vitrine ou un imprimeur. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!UUID.test(id)) return new Response("Introuvable", { status: 404, headers });
  const { sb, user } = await currentUser();
  if (!user) return new Response("Connexion requise", { status: 401, headers });
  // RLS : seuls le propriétaire et l'équipe du commerce le voient.
  const { data: est } = await sb.from("establishments").select("slug").eq("id", id).maybeSingle();
  if (!est) return new Response("Introuvable", { status: 404, headers });
  const png = await QRCode.toBuffer(`${SITE_URL}/e/${est.slug}`, { errorCorrectionLevel: "M", margin: 4, width: 1200, color: { dark: "#0B1840", light: "#FFFFFF" } });
  return new Response(new Uint8Array(png), { headers: { ...headers, "Content-Type": "image/png" } });
}
