import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { randomUUID } from "node:crypto";

// Valeurs publiques de l'instance Supabase locale (supabase start). Jamais de clés réelles ici.
export const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
export const ANON_KEY =
  process.env.SUPABASE_ANON_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
export const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";
export const DB_URL = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin = createClient(SUPABASE_URL, SERVICE_KEY, opts);
export const anon = () => createClient(SUPABASE_URL, ANON_KEY, opts);

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const c = new Client({ connectionString: DB_URL });
  await c.connect();
  try {
    return (await c.query(text, params)).rows as T[];
  } finally {
    await c.end();
  }
}

export const uid = () => randomUUID().slice(0, 8);

export async function newUser(label: string): Promise<{ client: SupabaseClient; id: string; email: string; password: string }> {
  const email = `${label}-${uid()}@test.cumul8.local`;
  const password = `Pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = createClient(SUPABASE_URL, ANON_KEY, opts);
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { client, id: data.user.id, email, password };
}

export async function rpc<T = any>(client: SupabaseClient, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function rpcError(client: SupabaseClient, fn: string, args: Record<string, unknown> = {}): Promise<string> {
  const { data, error } = await client.rpc(fn, args);
  if (error) return error.message;
  if (data && typeof data === "object" && "error" in data) return String((data as { error: unknown }).error);
  throw new Error(`${fn} aurait dû échouer`);
}

export async function newEstablishment(owner: SupabaseClient, opts: { threshold?: number; cooldown?: number } = {}) {
  const slug = `test-${uid()}`;
  const id = await rpc<string>(owner, "create_establishment", {
    p_name: "Café Test", p_slug: slug, p_sector: "cafe", p_city: "Toulouse",
    p_eligible_purchase: "café acheté", p_threshold: opts.threshold ?? 8,
    p_reward_label: "un café offert", p_conditions: "Hors boissons froides.",
  });
  await rpc(owner, "activate_establishment", { p_est: id });
  if (opts.cooldown !== undefined) await sql("update public.establishments set scan_cooldown_seconds=$1 where id=$2", [opts.cooldown, id]);
  return { id, slug };
}

/** Crée une carte côté client et récupère un identifiant de scan frais. */
export async function newCard(slug: string) {
  const visitor = anon();
  const created = await rpc<{ access_secret: string; recovery_code: string }>(visitor, "create_card", { p_slug: slug });
  const view = await rpc<any>(visitor, "card_view", { p_access_secret: created.access_secret, p_new_scan: true });
  return { ...created, scan: view.scan_token as string, visitor };
}

export const key = () => randomUUID();

import { createHmac } from "node:crypto";

/** TOTP RFC 6238 (SHA-1, 6 chiffres, 30 s) pour tester la MFA. */
export function totp(secretBase32: string, at = Date.now()): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secretBase32.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const bytes = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const h = createHmac("sha1", bytes).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Crée un administrateur (drapeau posé en base) avec une session vérifiée par MFA (aal2). */
export async function newAdmin() {
  const u = await newUser("admin");
  await sql("update public.profiles set is_platform_admin = true where id = $1", [u.id]);
  const { data: f, error } = await u.client.auth.mfa.enroll({ factorType: "totp" });
  if (error) throw error;
  const { error: e2 } = await u.client.auth.mfa.challengeAndVerify({ factorId: f.id, code: totp(f.totp.secret) });
  if (e2) throw e2;
  return u;
}
