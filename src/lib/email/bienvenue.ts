import "server-only";
import type { User } from "@supabase/supabase-js";
import { walletDb } from "@/lib/wallet/config";
import { emailReady, sendEmail } from "./send";
import { welcome } from "./templates";

/**
 * Email de bienvenue au gérant (étapes + guide PDF joint), juste après la confirmation de son adresse.
 * Un employé invité crée son compte de la même façon : il n'a rien à configurer, il ne le reçoit pas.
 * Ne lève jamais : un échec d'envoi ne doit pas gêner l'arrivée dans l'espace gérant.
 */
export async function sendWelcome(user: User): Promise<boolean> {
  if (!emailReady() || !user.email) return false;
  try {
    const { data: invitations, error } = await walletDb().from("invitations").select("id")
      .eq("email", user.email.toLowerCase()).is("accepted_at", null).is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()).limit(1);
    if (error) console.error("[email] bienvenue, lecture des invitations", error.message);
    if (invitations?.length) return false;
    const name = user.user_metadata?.display_name;
    const mail = welcome({ to: user.email, firstName: typeof name === "string" ? name : null });
    // Si l'envoi échoue avec le PDF, on renvoie sans pièce jointe : l'email contient aussi le lien vers le guide.
    return (await sendEmail(mail)) || (await sendEmail({ ...mail, attachments: undefined }));
  } catch (e) {
    console.error("[email] bienvenue", e);
    return false;
  }
}
