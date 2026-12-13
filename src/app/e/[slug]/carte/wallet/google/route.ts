import { NextResponse, type NextRequest } from "next/server";
import { getCardSecret } from "@/lib/card-cookie";
import { googleReady } from "@/lib/wallet/config";
import { ensurePass, googleSaveLink, WalletError } from "@/lib/wallet/service";

// Ajout à Google Wallet : crée l'objet chez Google puis redirige vers la page d'ajout de Google.
// L'ajout n'est confirmé que par Google ; Cumul8 n'affiche jamais de succès simulé.
export async function GET(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const back = (code: string) => NextResponse.redirect(new URL(`/e/${slug}/carte?wallet=${code}`, request.url), 303);
  if (!googleReady()) return back("indisponible");
  const secret = await getCardSecret(slug);
  if (!secret) return NextResponse.redirect(new URL(`/e/${slug}`, request.url), 303);
  try {
    const serial = await ensurePass(secret, "google");
    return NextResponse.redirect(await googleSaveLink(serial), 303);
  } catch (e) {
    console.error("[wallet] google add", e instanceof WalletError ? e.message : e);
    return back(e instanceof WalletError && e.message === "rate_limited" ? "limite" : "erreur");
  }
}
