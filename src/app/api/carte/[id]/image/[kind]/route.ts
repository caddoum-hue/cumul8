import { NextResponse } from "next/server";
import { loadImage } from "@/lib/carte/images";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Logo ou photo du bandeau d'un commerce, tels qu'envoyés par le gérant (carte web, aperçu).
export async function GET(request: Request, ctx: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await ctx.params;
  if (!UUID.test(id) || (kind !== "logo" && kind !== "banniere")) return new NextResponse(null, { status: 404 });
  const v = Number(new URL(request.url).searchParams.get("v")) || null;
  const img = await loadImage(id, kind, v);
  if (!img) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(img.data), {
    headers: {
      "content-type": img.mime,
      // L'adresse change avec la version : mise en cache longue possible.
      "cache-control": v ? "public, max-age=31536000, immutable" : "public, max-age=60",
      "x-content-type-options": "nosniff",
    },
  });
}
