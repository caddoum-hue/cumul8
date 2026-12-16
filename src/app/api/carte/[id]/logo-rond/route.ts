import { NextResponse } from "next/server";
import { loadImage } from "@/lib/carte/images";
import { logoTile } from "@/lib/carte/visuels";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Logo du commerce pour Google Wallet : Google l'affiche dans un rond, on le centre sur fond blanc.
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new NextResponse(null, { status: 404 });
  const logo = await loadImage(id, "logo");
  if (!logo) return new NextResponse(null, { status: 404 });
  const body = await logoTile(logo.dataUrl, "#FFFFFF", 660, false);
  return new NextResponse(new Uint8Array(body), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
