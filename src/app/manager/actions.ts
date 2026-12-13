"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";
import { SITE_URL } from "@/lib/env";
import type { StaffCard } from "@/lib/types";
import { ACCESS_SECRET_RE, SCAN_TOKEN_RE, normalizeShortCode } from "@/lib/validation";
import { syncPending } from "@/lib/wallet/service";

/** Après un tampon, un cadeau ou une correction : met à jour les pass Wallet sans faire attendre le comptoir. */
/** Après un changement de réglages : les pass de l'établissement ont été marqués par la base. */
function syncAllWalletAfter() {
  after(async () => {
    try { await syncPending(undefined, 200); } catch (e) { console.error("[wallet] sync", e); }
  });
}

function syncWalletAfter<T>(r: ActionResult<T>) {
  const cardId = r.ok ? (r.data as { card_id?: string } | null)?.card_id : undefined;
  if (!cardId) return r;
  after(async () => {
    try { await syncPending(cardId); } catch (e) { console.error("[wallet] sync", e); }
  });
  return r;
}

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string; code: string };
const uuid = z.string().uuid();

async function call<T>(fn: string, args: Record<string, unknown>): Promise<ActionResult<T>> {
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc(fn, args);
  if (error) {
    const code = errorCode(error.message);
    return { ok: false, code, error: frenchError(code) };
  }
  if (data && typeof data === "object" && "error" in data) {
    const code = String((data as { error: string }).error);
    return { ok: false, code, error: frenchError(code) };
  }
  return { ok: true, data: data as T };
}

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export type FormState = { error?: string; ok?: string } | undefined;

export async function createEstablishment(_: FormState, form: FormData): Promise<FormState> {
  const schema = z.object({
    name: z.string().trim().min(2).max(80),
    sector: z.enum(["cafe", "snack", "boulangerie", "barber", "restaurant", "autre"]),
    city: z.string().trim().max(80),
    eligible: z.string().trim().min(2).max(120),
    threshold: z.coerce.number().int().min(2).max(50),
    reward: z.string().trim().min(2).max(120),
    conditions: z.string().trim().max(600),
  });
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Vérifiez les champs : nom, achat éligible, seuil (2 à 50) et cadeau sont obligatoires." };
  const base = slugify(`${p.data.name}-${p.data.city}`) || "commerce";
  const slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  const r = await call<string>("create_establishment", {
    p_name: p.data.name, p_slug: slug, p_sector: p.data.sector, p_city: p.data.city,
    p_eligible_purchase: p.data.eligible, p_threshold: p.data.threshold, p_reward_label: p.data.reward, p_conditions: p.data.conditions,
  });
  if (!r.ok) return { error: r.error };
  redirect(`/manager/${r.data}`);
}

export async function activateEstablishment(estId: string): Promise<ActionResult> {
  if (!uuid.safeParse(estId).success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  const r = await call<null>("activate_establishment", { p_est: estId });
  revalidatePath(`/manager/${estId}`);
  return r;
}

export async function updateProgram(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({
    est: uuid, eligible: z.string().trim().min(2).max(120), threshold: z.coerce.number().int().min(2).max(50),
    reward: z.string().trim().min(2).max(120), conditions: z.string().trim().max(600),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: frenchError("invalid_input") };
  const r = await call("update_program", {
    p_est: p.data.est, p_eligible_purchase: p.data.eligible, p_threshold: p.data.threshold,
    p_reward_label: p.data.reward, p_conditions: p.data.conditions,
  });
  revalidatePath(`/manager/${p.data.est}`);
  if (r.ok) syncAllWalletAfter();
  return r.ok ? { ok: "Programme mis à jour." } : { error: r.error };
}

export async function updateEstablishment(_: FormState, form: FormData): Promise<FormState> {
  const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
  const p = z.object({
    est: uuid, name: z.string().trim().min(2).max(80), city: z.string().trim().max(80),
    brand: color, accent: color, phrase: z.string().trim().max(160), cooldown: z.coerce.number().int().min(0).max(86400),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: frenchError("invalid_input") };
  const r = await call("update_establishment", {
    p_est: p.data.est, p_name: p.data.name, p_city: p.data.city, p_brand_color: p.data.brand,
    p_accent_color: p.data.accent, p_poster_phrase: p.data.phrase, p_scan_cooldown_seconds: p.data.cooldown,
  });
  revalidatePath(`/manager/${p.data.est}`);
  if (r.ok) syncAllWalletAfter();
  return r.ok ? { ok: "Enregistré." } : { error: r.error };
}

export async function inviteStaff(_: { error?: string; ok?: string; link?: string } | undefined, form: FormData): Promise<{ error?: string; ok?: string; link?: string }> {
  const p = z.object({ est: uuid, email: z.string().trim().toLowerCase().email() }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Adresse email invalide." };
  const r = await call<string>("create_invitation", { p_est: p.data.est, p_email: p.data.email });
  if (!r.ok) return { error: r.error };
  revalidatePath(`/manager/${p.data.est}`);
  // Pas d'envoi d'email tant que le SMTP n'est pas configuré : le gérant transmet le lien lui-même.
  return { ok: "Invitation créée (valable 7 jours, usage unique). Transmettez ce lien à votre employé :", link: `${SITE_URL}/invitation#t=${r.data}` };
}

export async function revokeMember(estId: string, userId: string): Promise<ActionResult> {
  if (!uuid.safeParse(estId).success || !uuid.safeParse(userId).success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  const r = await call<null>("revoke_member", { p_est: estId, p_user: userId });
  revalidatePath(`/manager/${estId}`);
  return r;
}

export async function revokeInvitation(estId: string, invId: string): Promise<ActionResult> {
  if (!uuid.safeParse(estId).success || !uuid.safeParse(invId).success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  const r = await call<null>("revoke_invitation", { p_est: estId, p_invitation: invId });
  revalidatePath(`/manager/${estId}`);
  return r;
}

export async function acceptInvitation(token: string): Promise<ActionResult<string>> {
  if (!ACCESS_SECRET_RE.test(token)) return { ok: false, code: "invitation_invalid", error: frenchError("invitation_invalid") };
  return call<string>("accept_invitation", { p_token: token });
}

export async function reverseStamp(estId: string, eventId: number, reason: string, key: string): Promise<ActionResult<StaffCard>> {
  const p = z.object({ est: uuid, ev: z.number().int().positive(), reason: z.string().trim().min(3).max(300), key: uuid })
    .safeParse({ est: estId, ev: eventId, reason, key });
  if (!p.success) return { ok: false, code: "invalid_input", error: "Indiquez un motif (3 caractères minimum)." };
  const r = await call<StaffCard>("owner_reverse_stamp", { p_est: p.data.est, p_event_id: p.data.ev, p_reason: p.data.reason, p_idempotency_key: p.data.key });
  revalidatePath(`/manager/${estId}`);
  return syncWalletAfter(r);
}

// --- Comptoir ---------------------------------------------------------------
export async function lookupCard(estId: string, input: { scan?: string; code?: string }): Promise<ActionResult<StaffCard>> {
  if (!uuid.safeParse(estId).success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  const scan = input.scan?.trim();
  const code = normalizeShortCode(input.code);
  if (scan) {
    if (!SCAN_TOKEN_RE.test(scan)) {
      return { ok: false, code: "card_not_found", error: "Ce QR code n’est pas une carte client Cumul8 (le QR de l’affiche ne donne pas de tampon)." };
    }
    return call<StaffCard>("staff_lookup", { p_est: estId, p_scan_token: scan });
  }
  if (code) return call<StaffCard>("staff_lookup", { p_est: estId, p_short_code: code });
  return { ok: false, code: "code_invalid", error: frenchError("code_invalid") };
}

export async function addStamp(estId: string, cardId: string, key: string, override?: { reason: string }): Promise<ActionResult<StaffCard>> {
  const p = z.object({ est: uuid, card: uuid, key: uuid }).safeParse({ est: estId, card: cardId, key });
  if (!p.success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  return syncWalletAfter(await call<StaffCard>("staff_add_stamp", {
    p_est: p.data.est, p_card_id: p.data.card, p_idempotency_key: p.data.key,
    p_cooldown_override: Boolean(override), p_reason: override?.reason ?? null,
  }));
}

export async function redeemReward(estId: string, rewardId: string, key: string): Promise<ActionResult<StaffCard>> {
  const p = z.object({ est: uuid, reward: uuid, key: uuid }).safeParse({ est: estId, reward: rewardId, key });
  if (!p.success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  return syncWalletAfter(await call<StaffCard>("staff_redeem_reward", { p_est: p.data.est, p_reward_id: p.data.reward, p_idempotency_key: p.data.key }));
}
