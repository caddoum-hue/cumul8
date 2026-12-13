import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Valeurs dérivées d'un secret serveur (WALLET_SECRET) et du numéro de série du pass :
// elles peuvent être recalculées à chaque régénération du pass sans être stockées en clair.

const b64url = (b: Buffer) => b.toString("base64url");
const hmac = (secret: string, label: string, serial: string) =>
  createHmac("sha256", secret).update(`${label}:${serial}`).digest();

export const newSerial = () => b64url(randomBytes(18)); // 24 caractères, 144 bits

/** QR imprimé sur le pass, lu au comptoir comme celui de la carte web. */
export const walletScanToken = (secret: string, serial: string) => `C8W:${b64url(hmac(secret, "scan", serial))}`;

/** Empreinte stockée en base (même hachage que private.hash_secret). */
export const sha256Hex = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

/** Jeton d'authentification Apple (authenticationToken, 16 caractères minimum). */
export const appleAuthToken = (secret: string, serial: string) => b64url(hmac(secret, "apple-auth", serial));

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
