import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/wallet/tokens";
import { releaseScheduled, runAutomations, syncAllPending } from "@/lib/wallet/service";
import { appleCertExpiry, appleReady, googleReady } from "@/lib/wallet/config";
import { runTrialEmails } from "@/lib/email/essai";
import { runOnboardingEmails } from "@/lib/email/relance-demarrage";

// Tâche quotidienne (vercel.json), qui envoie « Authorization: Bearer $CRON_SECRET » :
// 1. crée les messages automatiques du jour (anniversaire, rappel cadeau, relance, bienvenue) et fait partir les promos programmées ;
// 2. propage tout ce qui est en attente vers Apple et Google, y compris les reprises sur échec ;
// 3. envoie les rappels de fin d'essai aux gérants (J-7, J-1, J0) ;
// 4. relance, 2 jours après l'inscription, les gérants qui n'ont pas encore démarré.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const auth = request.headers.get("authorization") ?? "";
  if (secret.length < 16 || !safeEqual(auth, `Bearer ${secret}`)) return new NextResponse("Non autorisé", { status: 401 });
  // Pas de message automatique tant qu'aucun Wallet n'est activé : ils partiraient tous d'un coup à l'activation.
  // Un échec ici (ex. migration des messages pas encore appliquée) ne doit pas bloquer les mises à jour des cartes.
  let messages: Awaited<ReturnType<typeof runAutomations>> | { error: string } = { cadeau: 0, relance: 0 };
  if (appleReady() || googleReady()) {
    try { messages = await runAutomations(); } catch (e) {
      console.error("[wallet] messages automatiques", e);
      messages = { error: "automations_failed" };
    }
  }
  let programmes: Awaited<ReturnType<typeof releaseScheduled>> | { error: string } = { sent: 0, skipped: 0 };
  if (appleReady() || googleReady()) {
    try { programmes = await releaseScheduled(); } catch (e) {
      console.error("[wallet] promos programmées", e);
      programmes = { error: "scheduled_failed" };
    }
  }
  let essai: Awaited<ReturnType<typeof runTrialEmails>> | { error: string };
  try { essai = await runTrialEmails(); } catch (e) {
    console.error("[email] rappels de fin d'essai", e);
    essai = { error: "trial_emails_failed" };
  }
  let demarrage: Awaited<ReturnType<typeof runOnboardingEmails>> | { error: string };
  try { demarrage = await runOnboardingEmails(); } catch (e) {
    console.error("[email] relance de démarrage", e);
    demarrage = { error: "onboarding_emails_failed" };
  }
  const out = await syncAllPending(40_000);
  const expiry = appleCertExpiry();
  const daysLeft = expiry ? Math.floor((expiry.getTime() - Date.now()) / 86_400_000) : null;
  if (daysLeft !== null && daysLeft < 30) console.warn(`[wallet] certificat Apple : expire dans ${daysLeft} jours, à renouveler (docs/WALLET.md)`);
  return NextResponse.json({ ...out, messages, programmes, essai, demarrage, appleCertDaysLeft: daysLeft });
}
