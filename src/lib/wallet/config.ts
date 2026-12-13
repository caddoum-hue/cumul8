import "server-only";
import { X509Certificate } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

// Variables serveur uniquement (jamais NEXT_PUBLIC_), saisies dans Vercel. Voir docs/WALLET.md.
// Une valeur PEM ou JSON peut être collée telle quelle (multi-lignes) ou encodée en base64.

const env = (k: string) => (process.env[k] ?? "").trim();

/** Accepte un PEM brut, un PEM dont les retours à la ligne sont écrits « \n », ou du base64. */
export function readPem(raw: string): string {
  if (!raw) return "";
  if (raw.includes("-----BEGIN")) return raw.replace(/\\n/g, "\n");
  try {
    const decoded = Buffer.from(raw, "base64").toString("utf8");
    return decoded.includes("-----BEGIN") ? decoded : "";
  } catch {
    return "";
  }
}

function readJson(raw: string): Record<string, string> | null {
  if (!raw) return null;
  for (const candidate of [raw, Buffer.from(raw, "base64").toString("utf8")]) {
    try {
      const v = JSON.parse(candidate);
      if (v && typeof v === "object") return v;
    } catch { /* essai suivant */ }
  }
  return null;
}

export function walletSecret() {
  return env("WALLET_SECRET");
}

export function appleConfig() {
  return {
    enabled: env("WALLET_APPLE_ENABLED") === "true",
    passTypeId: env("APPLE_PASS_TYPE_ID"),
    teamId: env("APPLE_TEAM_ID"),
    cert: readPem(env("APPLE_PASS_CERT_PEM")),
    key: readPem(env("APPLE_PASS_KEY_PEM")),
    keyPassphrase: env("APPLE_PASS_KEY_PASSPHRASE") || undefined,
    wwdr: readPem(env("APPLE_WWDR_CERT_PEM")),
  };
}

export function googleConfig() {
  const sa = readJson(env("GOOGLE_WALLET_SERVICE_ACCOUNT_JSON"));
  return {
    enabled: env("WALLET_GOOGLE_ENABLED") === "true",
    issuerId: env("GOOGLE_WALLET_ISSUER_ID"),
    clientEmail: sa?.client_email ?? "",
    privateKey: (sa?.private_key ?? "").replace(/\\n/g, "\n"),
  };
}

/** Chaque Wallet s'active indépendamment. Sans identifiants complets, le bouton reste masqué. */
export function appleReady() {
  const c = appleConfig();
  return c.enabled && walletSecret().length >= 32 && /^pass\./.test(c.passTypeId) && /^[A-Z0-9]{10}$/.test(c.teamId)
    && Boolean(c.cert && c.key && c.wwdr);
}

export function googleReady() {
  const c = googleConfig();
  return c.enabled && walletSecret().length >= 32 && /^\d{10,25}$/.test(c.issuerId)
    && c.clientEmail.includes("@") && c.privateKey.includes("PRIVATE KEY");
}

/** Client « service » réservé aux routes Wallet (fonctions wallet_* accordées à service_role seulement). */
export function walletDb() {
  return createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Date d'expiration du certificat de pass Apple (à renouveler avant, sinon plus aucun ajout ni mise à jour). */
export function appleCertExpiry(): Date | null {
  const cert = appleConfig().cert;
  if (!cert) return null;
  try { return new Date(new X509Certificate(cert).validTo); } catch { return null; }
}
