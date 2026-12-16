import { NextResponse, type NextRequest } from "next/server";
import { getCardSecret } from "@/lib/card-cookie";
import { appleReady } from "@/lib/wallet/config";
import { ensurePass, passData, renderApplePass, WalletError } from "@/lib/wallet/service";

// Téléchargement du pass Apple de la carte enregistrée dans ce navigateur (cookie httpOnly).
export async function GET(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const back = (code: string) => NextResponse.redirect(new URL(`/e/${slug}/carte?wallet=${code}`, request.url), 303);
  if (!appleReady()) return back("indisponible");
  const secret = await getCardSecret(slug);
  if (!secret) return NextResponse.redirect(new URL(`/e/${slug}`, request.url), 303);
  try {
    const serial = await ensurePass(secret, "apple");
    const data = await passData(serial);
    if (!data) return back("erreur");
    const body = await renderApplePass(data);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "content-type": "application/vnd.apple.pkpass",
        "content-disposition": `attachment; filename="carte-${slug}.pkpass"`,
        "cache-control": "no-store",
        "last-modified": new Date(data.updated_at).toUTCString(),
      },
    });
  } catch (e) {
    console.error("[wallet] apple add", e instanceof WalletError ? e.message : e);
    return back(e instanceof WalletError && e.message === "rate_limited" ? "limite" : "erreur");
  }
}
