import { CLOSED, TO_CONTACT, type Lead } from "@/lib/prospection";

export const parisDay = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
export const inDays = (n: number, from = new Date()) => parisDay(new Date(from.getTime() + n * 86_400_000));
export const frDate = (d: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "2-digit" }) : "");
/** À relancer : relance arrivée à échéance, ou statut posé à la main sans date. */
export const isDue = (l: Lead, today: string) =>
  !l.opposed_at && !CLOSED.includes(l.status) && (l.next_due ? l.next_due <= today : l.status === "a_relancer");
export const isUntouched = (l: Lead) => l.contact_count === 0 && TO_CONTACT.includes(l.status);
export const instagramUrl = (handle: string) => `https://www.instagram.com/${handle}/`;

/** Copie immédiate (pendant le clic), avec repli sur le presse-papiers moderne. */
export async function copyText(text: string): Promise<boolean> {
  const t = document.createElement("textarea");
  t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
  document.body.appendChild(t); t.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  t.remove();
  if (ok) return true;
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
/** Copie puis ouvre l'onglet dans le même clic, sinon le navigateur le bloque. Ne change aucun statut. */
export function copyAndOpen(text: string, url: string): Promise<boolean> {
  const copied = copyText(text);
  window.open(url, "_blank", "noopener,noreferrer");
  return copied;
}
