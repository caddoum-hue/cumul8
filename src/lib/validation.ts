/** Contenu attendu du QR individuel d'une carte (identifiant de présentation opaque). */
export const SCAN_TOKEN_RE = /^C8:[A-Za-z0-9_-]{20,64}$/;
/** Secret de consultation (lien privé / cookie). */
export const ACCESS_SECRET_RE = /^[A-Za-z0-9_-]{40,64}$/;

export function normalizeShortCode(input: string | undefined | null): string | null {
  const digits = (input ?? "").replace(/\D/g, "");
  return digits.length === 6 ? digits : null;
}
