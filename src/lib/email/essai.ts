import "server-only";
import { lireOffre } from "@/lib/billing/offre";
import { walletDb } from "@/lib/wallet/config";
import { emailReady, sendEmail } from "./send";
import { trialReminder, type TrialKind } from "./templates";

type Due = { establishment_id: string; name: string; owner_email: string; owner_name: string | null; trial_ends_at: string; kind: TrialKind };

/**
 * Rappels de fin d'essai au gérant (J-7, J-1, J0), lancés par la tâche quotidienne.
 * Chaque envoi est réservé en base avant l'appel à Resend (jamais deux fois le même), et libéré en cas d'échec
 * pour être retenté le lendemain. Sans clé Resend, rien n'est réservé : les rappels partiront dès la configuration.
 */
export async function runTrialEmails(): Promise<{ sent: number; failed: number; skipped?: string }> {
  if (!emailReady()) return { sent: 0, failed: 0, skipped: "resend_absent" };
  const db = walletDb();
  const { data, error } = await db.rpc("service_trial_emails_due");
  if (error) throw new Error(error.message);
  let sent = 0, failed = 0;
  for (const d of (data ?? []) as Due[]) {
    // Tarif illisible : on n'annonce pas un prix faux, le rappel sera retenté demain.
    let reserve: number | null;
    try { reserve = await lireOffre(db, d.establishment_id); } catch (e) { console.error("[email] tarif", e); failed++; continue; }
    const { data: claimed } = await db.rpc("service_trial_email_claim", { p_est: d.establishment_id, p_kind: d.kind });
    if (!claimed) continue;
    const ok = await sendEmail(trialReminder({
      kind: d.kind, to: d.owner_email, firstName: d.owner_name, business: d.name, estId: d.establishment_id, endsAt: new Date(d.trial_ends_at), reservedYearlyCents: reserve,
    }));
    if (ok) sent++;
    else { failed++; await db.rpc("service_trial_email_release", { p_est: d.establishment_id, p_kind: d.kind }); }
  }
  return { sent, failed };
}
