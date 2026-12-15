import "server-only";
import { SITE_URL } from "@/lib/env";
import { pushPassUpdates } from "./apns";
import { APPLE_PASS_IMAGES } from "./assets";
import { appleConfig, appleReady, googleConfig, googleReady, walletDb, walletSecret } from "./config";
import { applePassJson, googleClass, googleClassId, googleMessage, googleObject, googleObjectId, type WalletPassData } from "./content";
import { addObjectMessage, patchObject, saveUrl, upsert } from "./google";
import { buildPkpass } from "./pkpass";
import { appleAuthToken, newSerial, sha256Hex, walletScanToken } from "./tokens";

export const APPLE_WS_PATH = "/api/wallet/apple";

export class WalletError extends Error {}

function rpcError(message: string) {
  const code = /card_not_found|establishment_inactive|rate_limited|invalid_input|not_found/.exec(message)?.[0] ?? "wallet_error";
  return new WalletError(code);
}

/** Crée ou retrouve le pass de la carte identifiée par son secret de consultation. */
export async function ensurePass(accessSecret: string, platform: "apple" | "google") {
  const serial = newSerial();
  const { data, error } = await walletDb().rpc("wallet_ensure_pass", {
    p_access_secret: accessSecret, p_platform: platform, p_serial: serial,
    p_scan_hash: sha256Hex(walletScanToken(walletSecret(), serial)),
  });
  if (error) throw rpcError(error.message);
  return (data as { serial: string }).serial;
}

export async function passData(serial: string): Promise<WalletPassData | null> {
  const { data, error } = await walletDb().rpc("wallet_pass_data", { p_serial: serial });
  if (error) throw rpcError(error.message);
  return (data as WalletPassData | null) ?? null;
}

// --- Apple -------------------------------------------------------------------
export function renderApplePass(d: WalletPassData) {
  const c = appleConfig();
  const secret = walletSecret();
  const json = applePassJson(d, {
    passTypeId: c.passTypeId, teamId: c.teamId, siteUrl: SITE_URL,
    webServiceURL: `${SITE_URL}${APPLE_WS_PATH}`,
    authToken: appleAuthToken(secret, d.serial),
    barcode: walletScanToken(secret, d.serial),
  });
  const images = Object.fromEntries(Object.entries(APPLE_PASS_IMAGES).map(([k, v]) => [k, Buffer.from(v, "base64")]));
  return buildPkpass(json, images, { cert: c.cert, key: c.key, keyPassphrase: c.keyPassphrase, wwdr: c.wwdr });
}

// --- Google ------------------------------------------------------------------
const gCreds = () => { const g = googleConfig(); return { clientEmail: g.clientEmail, privateKey: g.privateKey }; };

/** Crée/met à jour la classe de l'établissement et l'objet de la carte, puis renvoie le lien d'ajout. */
export async function googleSaveLink(serial: string) {
  const d = await passData(serial);
  if (!d) throw new WalletError("not_found");
  const g = googleConfig();
  const opts = { issuerId: g.issuerId, siteUrl: SITE_URL };
  await upsert(gCreds(), "loyaltyClass", googleClass(d.establishment, opts));
  await upsert(gCreds(), "loyaltyObject", googleObject(d, { ...opts, barcode: walletScanToken(walletSecret(), serial) }));
  return saveUrl(gCreds(), googleObjectId(g.issuerId, serial), googleClassId(g.issuerId, d.establishment.id), new URL(SITE_URL).origin);
}

// --- Propagation des changements (tampon, cadeau, réglages) ------------------
type Pending = {
  serial: string; platform: "apple" | "google"; updated_at: string; attempts: number; push_tokens: string[];
  notified_message_id: string | null;
};

/**
 * Propage les passes marqués « à resynchroniser » par la base. Appelée après chaque tampon / cadeau
 * (sans bloquer le comptoir) et par la tâche planifiée pour les reprises. N'échoue jamais bruyamment :
 * l'erreur est consignée en base (last_sync_error) et retentée plus tard.
 */
export async function syncPending(cardId?: string, limit = 50) {
  const apple = appleReady();
  const google = googleReady();
  if (!apple && !google) return { processed: 0, failed: 0 };
  const db = walletDb();
  const { data, error } = await db.rpc("wallet_pending", { p_card: cardId ?? null, p_limit: limit });
  if (error) throw new Error(`wallet_pending: ${error.message}`);
  let failed = 0;
  const items = (data as Pending[]).filter((p) => (p.platform === "apple" ? apple : google));
  for (const p of items) {
    let ok = true;
    let err: string | null = null;
    let messageId: string | null = null;
    try {
      if (p.platform === "google") {
        const d = await passData(p.serial);
        if (d) {
          const g = googleConfig();
          await patchObject(gCreds(), googleObject(d, { issuerId: g.issuerId, siteUrl: SITE_URL, barcode: walletScanToken(walletSecret(), p.serial) }));
          // Nouveau message du commerçant : ajouté à la carte avec notification.
          const m = d.message && d.message.id !== p.notified_message_id && !d.voided ? googleMessage(d, true) : null;
          if (m) await addObjectMessage(gCreds(), googleObjectId(g.issuerId, p.serial), m);
          messageId = d.message?.id ?? null;
        }
      } else if (p.push_tokens.length > 0) {
        const c = appleConfig();
        const res = await pushPassUpdates(p.push_tokens, { cert: c.cert, key: c.key, passphrase: c.keyPassphrase, topic: c.passTypeId });
        for (const r of res.filter((r) => r.gone)) await db.rpc("wallet_apple_drop_token", { p_push_token: r.token });
        const bad = res.filter((r) => !r.ok && !r.gone);
        if (bad.length) { ok = false; err = `apns ${bad.map((b) => `${b.status} ${b.reason ?? ""}`).join(", ")}`; }
      }
    } catch (e) {
      ok = false;
      err = e instanceof Error ? e.message : String(e);
    }
    if (!ok) failed++;
    // p_message seulement s'il y a un message : l'appel reste compatible avec une base sans la migration des messages.
    await db.rpc("wallet_sync_result", {
      p_serial: p.serial, p_seen: p.updated_at, p_ok: ok, p_error: err, ...(ok && messageId ? { p_message: messageId } : {}),
    });
  }
  return { processed: items.length, failed };
}

/**
 * Propage tout ce qui est en attente (envoi d'une promo à tous, tâche quotidienne), par lots,
 * dans la limite de temps donnée. S'arrête aussi si un lot entier échoue (reprise au prochain passage).
 */
export async function syncAllPending(budgetMs = 45_000) {
  const start = Date.now();
  const total = { processed: 0, failed: 0 };
  for (;;) {
    const r = await syncPending(undefined, 200);
    total.processed += r.processed;
    total.failed += r.failed;
    if (r.processed < 200 || r.failed === r.processed || Date.now() - start > budgetMs) return total;
  }
}

/** Crée les rappels « cadeau » et les relances du jour (marque les pass concernés à resynchroniser). */
export async function runAutomations() {
  const { data, error } = await walletDb().rpc("wallet_run_automations", { p_limit: 2000 });
  if (error) throw new Error(`wallet_run_automations: ${error.message}`);
  return data as { cadeau: number; relance: number };
}
