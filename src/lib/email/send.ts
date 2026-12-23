import "server-only";

// Emails transactionnels envoyés par l'application (Resend, API HTTP). Côté serveur uniquement.
// Sans RESEND_API_KEY, rien ne part et l'appel renvoie false : le site continue de fonctionner.
// Les emails d'authentification (inscription, mot de passe) passent toujours par Supabase (SMTP Resend).
export const EMAIL_FROM = process.env.EMAIL_FROM || "Cumul8 <no-reply@notif.getcumul8.com>";
/** Destinataire des alertes internes (demandes de démo/aperçu). Redirigé vers le Gmail de Kader côté Namecheap. */
export const ALERT_EMAIL = process.env.ALERT_EMAIL || "contact@getcumul8.com";
export const REPLY_TO = process.env.EMAIL_REPLY_TO || "contact@getcumul8.com";

export function emailReady() {
  return (process.env.RESEND_API_KEY ?? "").startsWith("re_");
}

export const looksLikeEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim()) && s.trim().length <= 160;

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string; tag?: string;
  /** Pièces jointes, téléchargées par Resend à leur adresse publique au moment de l'envoi. */
  attachments?: { filename: string; path: string }[];
};

/** Envoie un email. Ne lève jamais : un échec est journalisé et renvoie false. */
export async function sendEmail(m: Email): Promise<boolean> {
  if (!emailReady()) {
    console.warn(`[email] RESEND_API_KEY absente : « ${m.subject} » non envoyé`);
    return false;
  }
  if (!looksLikeEmail(m.to)) return false;
  try {
    const res = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: EMAIL_FROM, to: [m.to.trim()], subject: m.subject, html: m.html, text: m.text,
        reply_to: m.replyTo ?? REPLY_TO, tags: m.tag ? [{ name: "type", value: m.tag }] : undefined, attachments: m.attachments,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(`[email] échec ${res.status} pour « ${m.subject} » : ${(await res.text()).slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`[email] erreur pour « ${m.subject} »`, e);
    return false;
  }
}
