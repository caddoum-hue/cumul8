import { createSign } from "node:crypto";

// Google Wallet : API REST « walletobjects » avec un compte de service, sans dépendance externe.
// Doc : https://developers.google.com/wallet/retail/loyalty-cards

const API = "https://walletobjects.googleapis.com/walletobjects/v1";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/wallet_object.issuer";

export type GoogleCreds = { clientEmail: string; privateKey: string };
type Fetch = typeof fetch;

export function signJwt(claims: object, privateKey: string) {
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${enc({ alg: "RS256", typ: "JWT" })}.${enc(claims)}`;
  return `${body}.${createSign("RSA-SHA256").update(body).sign(privateKey).toString("base64url")}`;
}

let cached: { token: string; exp: number; email: string } | null = null;

export async function accessToken(c: GoogleCreds, f: Fetch = fetch): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.email === c.clientEmail && cached.exp - 60 > now) return cached.token;
  const assertion = signJwt({ iss: c.clientEmail, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }, c.privateKey);
  const res = await f(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!res.ok) throw new Error(`google_oauth_${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: j.access_token, exp: now + j.expires_in, email: c.clientEmail };
  return j.access_token;
}

async function call(c: GoogleCreds, method: string, path: string, body: object | undefined, f: Fetch) {
  const res = await f(`${API}${path}`, {
    method,
    headers: { authorization: `Bearer ${await accessToken(c, f)}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function fail(res: Response, what: string): Promise<never> {
  const text = await res.text().catch(() => "");
  throw new Error(`google_${what}_${res.status} ${text.slice(0, 300)}`);
}

/** Crée la ressource (classe ou objet) ou la met à jour si elle existe déjà. */
export async function upsert(c: GoogleCreds, kind: "loyaltyClass" | "loyaltyObject", resource: { id: string }, f: Fetch = fetch) {
  const ins = await call(c, "POST", `/${kind}`, resource, f);
  if (ins.ok) return "created" as const;
  if (ins.status !== 409) return fail(ins, `${kind}_insert`);
  const upd = await call(c, "PATCH", `/${kind}/${encodeURIComponent(resource.id)}`, resource, f);
  if (!upd.ok) return fail(upd, `${kind}_patch`);
  return "updated" as const;
}

export async function patchObject(c: GoogleCreds, resource: { id: string }, f: Fetch = fetch) {
  const res = await call(c, "PATCH", `/loyaltyObject/${encodeURIComponent(resource.id)}`, resource, f);
  if (res.status === 404) return upsert(c, "loyaltyObject", resource, f);
  if (!res.ok) return fail(res, "loyaltyObject_patch");
  return "updated" as const;
}

/**
 * Ajoute un message à la carte. En TEXT_AND_NOTIFY, Google envoie une notification
 * (au plus 3 par carte et par 24 h, sinon QuotaExceeded) : dans ce cas, le message est ajouté sans notification.
 */
export async function addObjectMessage(c: GoogleCreds, objectId: string, message: { messageType: string }, f: Fetch = fetch) {
  const path = `/loyaltyObject/${encodeURIComponent(objectId)}/addMessage`;
  const res = await call(c, "POST", path, { message }, f);
  if (res.ok) return "notified" as const;
  const text = await res.text().catch(() => "");
  if (message.messageType === "TEXT_AND_NOTIFY" && (res.status === 429 || /quota/i.test(text))) {
    const again = await call(c, "POST", path, { message: { ...message, messageType: "TEXT" } }, f);
    if (again.ok) return "added_without_notification" as const;
    return fail(again, "loyaltyObject_addMessage");
  }
  throw new Error(`google_loyaltyObject_addMessage_${res.status} ${text.slice(0, 300)}`);
}

/** Lien « Ajouter à Google Wallet » : JWT signé qui référence l'objet déjà créé côté Google. */
export function saveUrl(c: GoogleCreds, objectId: string, classId: string, origin: string) {
  const jwt = signJwt({
    iss: c.clientEmail, aud: "google", typ: "savetowallet", iat: Math.floor(Date.now() / 1000),
    origins: [origin],
    payload: { loyaltyObjects: [{ id: objectId, classId }] },
  }, c.privateKey);
  return `https://pay.google.com/gp/v/save/${jwt}`;
}
