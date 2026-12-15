import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/wallet/tokens";
import { runAutomations, syncAllPending } from "@/lib/wallet/service";
import { appleCertExpiry, appleReady, googleReady } from "@/lib/wallet/config";

// Tâche quotidienne (vercel.json), qui envoie « Authorization: Bearer $CRON_SECRET » :
// 1. crée les messages automatiques du jour (rappel cadeau, relance après X jours sans visite) ;
// 2. propage tout ce qui est en attente vers Apple et Google, y compris les reprises sur échec.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const auth = request.headers.get("authorization") ?? "";
  if (secret.length < 16 || !safeEqual(auth, `Bearer ${secret}`)) return new NextResponse("Non autorisé", { status: 401 });
  // Pas de message automatique tant qu'aucun Wallet n'est activé : ils partiraient tous d'un coup à l'activation.
  // Un échec ici (ex. migration des messages pas encore appliquée) ne doit pas bloquer les mises à jour des cartes.
  let messages: { cadeau: number; relance: number } | { error: string } = { cadeau: 0, relance: 0 };
  if (appleReady() || googleReady()) {
    try { messages = await runAutomations(); } catch (e) {
      console.error("[wallet] messages automatiques", e);
      messages = { error: "automations_failed" };
    }
  }
  const out = await syncAllPending(45_000);
  const expiry = appleCertExpiry();
  const daysLeft = expiry ? Math.floor((expiry.getTime() - Date.now()) / 86_400_000) : null;
  if (daysLeft !== null && daysLeft < 30) console.warn(`[wallet] certificat Apple : expire dans ${daysLeft} jours, à renouveler (docs/WALLET.md)`);
  return NextResponse.json({ ...out, messages, appleCertDaysLeft: daysLeft });
}
