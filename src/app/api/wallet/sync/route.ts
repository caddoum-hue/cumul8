import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/wallet/tokens";
import { syncPending } from "@/lib/wallet/service";
import { appleCertExpiry } from "@/lib/wallet/config";

// Reprise des mises à jour Wallet en échec. Appelée par la tâche planifiée Vercel (vercel.json),
// qui envoie « Authorization: Bearer $CRON_SECRET ».
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const auth = request.headers.get("authorization") ?? "";
  if (secret.length < 16 || !safeEqual(auth, `Bearer ${secret}`)) return new NextResponse("Non autorisé", { status: 401 });
  const out = await syncPending(undefined, 200);
  const expiry = appleCertExpiry();
  const daysLeft = expiry ? Math.floor((expiry.getTime() - Date.now()) / 86_400_000) : null;
  if (daysLeft !== null && daysLeft < 30) console.warn(`[wallet] certificat Apple : expire dans ${daysLeft} jours, à renouveler (docs/WALLET.md)`);
  return NextResponse.json({ ...out, appleCertDaysLeft: daysLeft });
}
