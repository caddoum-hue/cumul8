import "server-only";
import { walletDb } from "@/lib/wallet/config";
import { emailReady, sendEmail } from "./send";
import { onboardingReminder, type OnboardingKind } from "./templates";

type Due = { user_id: string; email: string; first_name: string | null; kind: OnboardingKind; establishment_id: string | null; name: string | null };

/**
 * Relance de démarrage, 2 jours après l'inscription, si le gérant n'a pas créé, activé ou utilisé sa carte.
 * Une seule par compte, réservée en base avant l'envoi et libérée en cas d'échec (comme les rappels de fin d'essai).
 */
export async function runOnboardingEmails(): Promise<{ sent: number; failed: number; skipped?: string }> {
  if (!emailReady()) return { sent: 0, failed: 0, skipped: "resend_absent" };
  const db = walletDb();
  const { data, error } = await db.rpc("service_onboarding_emails_due");
  if (error) throw new Error(error.message);
  let sent = 0, failed = 0;
  for (const d of (data ?? []) as Due[]) {
    const { data: claimed } = await db.rpc("service_onboarding_email_claim", { p_user: d.user_id, p_kind: d.kind });
    if (!claimed) continue;
    const ok = await sendEmail(onboardingReminder({ kind: d.kind, to: d.email, firstName: d.first_name, business: d.name, estId: d.establishment_id }));
    if (ok) sent++;
    else { failed++; await db.rpc("service_onboarding_email_release", { p_user: d.user_id }); }
  }
  return { sent, failed };
}
