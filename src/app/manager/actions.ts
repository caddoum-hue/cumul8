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
import { syncAllPending, syncPending } from "@/lib/wallet/service";
import { geocodeAddress } from "@/lib/geocodage";
import { sendEmail } from "@/lib/email/send";
import { staffInvitation } from "@/lib/email/templates";
import { setCounterToken } from "@/lib/comptoir";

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
  revalidatePath(`/manager/${estId}`, "layout");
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
  revalidatePath(`/manager/${p.data.est}`, "layout");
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
  revalidatePath(`/manager/${p.data.est}`, "layout");
  if (r.ok) syncAllWalletAfter();
  return r.ok ? { ok: "Enregistré." } : { error: r.error };
}

export async function inviteStaff(_: { error?: string; ok?: string; link?: string } | undefined, form: FormData): Promise<{ error?: string; ok?: string; link?: string }> {
  const p = z.object({ est: uuid, email: z.string().trim().toLowerCase().email() }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Adresse email invalide." };
  const r = await call<string>("create_invitation", { p_est: p.data.est, p_email: p.data.email });
  if (!r.ok) return { error: r.error };
  revalidatePath(`/manager/${p.data.est}`, "layout");
  const link = `${SITE_URL}/invitation#t=${r.data}`;
  // L'invitation part aussi par email (si Resend est configuré) ; le lien reste affiché en secours.
  const sb = await supabaseServer();
  const [{ data: est }, { data: auth }] = await Promise.all([
    sb.from("establishments").select("name").eq("id", p.data.est).maybeSingle(), sb.auth.getUser(),
  ]);
  const { data: me } = auth.user ? await sb.from("profiles").select("display_name").eq("id", auth.user.id).maybeSingle() : { data: null };
  const sent = await sendEmail(staffInvitation({ to: p.data.email, business: est?.name ?? "votre commerce", inviter: me?.display_name, link }));
  return {
    ok: sent
      ? `Invitation envoyée par email à ${p.data.email} (valable 7 jours, usage unique). Vous pouvez aussi lui transmettre ce lien :`
      : "Invitation créée (valable 7 jours, usage unique). Transmettez ce lien à votre employé :",
    link,
  };
}

export async function revokeMember(estId: string, userId: string): Promise<ActionResult> {
  if (!uuid.safeParse(estId).success || !uuid.safeParse(userId).success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  const r = await call<null>("revoke_member", { p_est: estId, p_user: userId });
  revalidatePath(`/manager/${estId}`, "layout");
  return r;
}

export async function revokeInvitation(estId: string, invId: string): Promise<ActionResult> {
  if (!uuid.safeParse(estId).success || !uuid.safeParse(invId).success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  const r = await call<null>("revoke_invitation", { p_est: estId, p_invitation: invId });
  revalidatePath(`/manager/${estId}`, "layout");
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
  revalidatePath(`/manager/${estId}`, "layout");
  return syncWalletAfter(r);
}

export async function reversePaperImport(estId: string, eventId: number, reason: string, key: string): Promise<ActionResult<StaffCard>> {
  const p = z.object({ est: uuid, ev: z.number().int().positive(), reason: z.string().trim().min(3).max(300), key: uuid })
    .safeParse({ est: estId, ev: eventId, reason, key });
  if (!p.success) return { ok: false, code: "invalid_input", error: "Indiquez un motif (3 caractères minimum)." };
  const r = await call<StaffCard>("owner_reverse_paper_import", { p_est: p.data.est, p_event_id: p.data.ev, p_reason: p.data.reason, p_idempotency_key: p.data.key });
  revalidatePath(`/manager/${estId}`, "layout");
  return syncWalletAfter(r);
}

export async function setPaperImport(_: FormState, form: FormData): Promise<FormState> {
  const est = uuid.safeParse(form.get("est"));
  if (!est.success) return { error: frenchError("invalid_input") };
  const enabled = form.get("enabled") === "on";
  const r = await call("owner_set_paper_import", { p_est: est.data, p_enabled: enabled });
  revalidatePath(`/manager/${est.data}`, "layout");
  if (!r.ok) return { error: r.error };
  return { ok: enabled ? "Activé : le bouton apparaît au comptoir." : "Désactivé : le bouton n’apparaît plus au comptoir." };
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

export async function importPaper(estId: string, cardId: string, count: number, key: string): Promise<ActionResult<StaffCard>> {
  const p = z.object({ est: uuid, card: uuid, count: z.number().int().min(1).max(49), key: uuid }).safeParse({ est: estId, card: cardId, count, key });
  if (!p.success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  return syncWalletAfter(await call<StaffCard>("staff_import_paper", { p_est: p.data.est, p_card_id: p.data.card, p_count: p.data.count, p_idempotency_key: p.data.key }));
}

export async function redeemReward(estId: string, rewardId: string, key: string): Promise<ActionResult<StaffCard>> {
  const p = z.object({ est: uuid, reward: uuid, key: uuid }).safeParse({ est: estId, reward: rewardId, key });
  if (!p.success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  return syncWalletAfter(await call<StaffCard>("staff_redeem_reward", { p_est: p.data.est, p_reward_id: p.data.reward, p_idempotency_key: p.data.key }));
}

// --- Messages aux clients (Wallet) -----------------------------------------
const parisDate = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

const AUDIENCE = z.enum(["all", "nouveaux", "reguliers", "absents", "proches", "cadeau"]);

export async function sendPromo(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ est: uuid, body: z.string().trim().min(3).max(140), audience: AUDIENCE.default("all"), date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional() }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Écrivez un message de 3 à 140 caractères." };
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("owner_send_promo", { p_est: p.data.est, p_body: p.data.body.replace(/\s+/g, " "), p_audience: p.data.audience, ...(p.data.date ? { p_date: p.data.date } : {}) });
  if (error) return { error: frenchError(errorCode(error.message)) };
  const d = data as { recipients?: number; error?: string; next_at?: string; scheduled_for?: string | null };
  if (d.error) {
    const msg = frenchError(d.error);
    return { error: d.next_at ? `${msg} Prochain envoi possible ${parisDate(d.next_at)}.` : msg };
  }
  revalidatePath(`/manager/${p.data.est}`, "layout");
  if (d.scheduled_for) return { ok: `Message programmé pour le ${parisDate(d.scheduled_for).replace(/ à .*/, "")}, il partira le matin vers 10 h.` };
  after(async () => {
    try { await syncAllPending(25_000); } catch (e) { console.error("[wallet] promo", e); }
  });
  const n = d.recipients ?? 0;
  return { ok: `Message envoyé à ${n} client${n > 1 ? "s" : ""}. Il arrive sur leur téléphone dans les minutes qui viennent.` };
}

export async function updateMessageSettings(_: FormState, form: FormData): Promise<FormState> {
  const text = z.string().trim().min(3).max(140);
  const p = z.object({
    est: uuid,
    gift_enabled: z.string().optional(), gift_days: z.coerce.number().int().min(2).max(60), gift_text: text,
    winback_enabled: z.string().optional(), winback_days: z.coerce.number().int().min(14).max(180), winback_text: text,
    welcome_enabled: z.string().optional(), welcome_text: text,
    almost_enabled: z.string().optional(), almost_text: text,
    birthday_enabled: z.string().optional(), birthday_text: text, birthday_gift: z.string().trim().min(2).max(60),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Vérifiez les champs : rappel cadeau entre 2 et 60 jours, relance entre 14 et 180 jours, textes de 3 à 140 caractères, cadeau d’anniversaire de 2 à 60 caractères." };
  const d = p.data;
  const r = await call("owner_update_message_settings", {
    p_est: d.est,
    p_gift_enabled: d.gift_enabled === "on", p_gift_days: d.gift_days, p_gift_text: d.gift_text,
    p_winback_enabled: d.winback_enabled === "on", p_winback_days: d.winback_days, p_winback_text: d.winback_text,
    p_welcome_enabled: d.welcome_enabled === "on", p_welcome_text: d.welcome_text,
    p_almost_enabled: d.almost_enabled === "on", p_almost_text: d.almost_text,
    p_birthday_enabled: d.birthday_enabled === "on", p_birthday_text: d.birthday_text, p_birthday_gift: d.birthday_gift,
  });
  revalidatePath(`/manager/${d.est}`, "layout");
  return r.ok ? { ok: "Messages automatiques enregistrés." } : { error: r.error };
}

/** Lien « Laisser un avis Google » affiché sur la carte des clients (vide = retiré). */
export async function setReviewUrl(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ est: uuid, url: z.string().trim().max(300) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Lien trop long." };
  const url = p.data.url;
  if (url && !/^https:\/\/(g\.page|search\.google\.com|www\.google\.[a-z.]{2,6}|google\.[a-z.]{2,6}|maps\.app\.goo\.gl|maps\.google\.[a-z.]{2,6})\/[^\s<>"']*$/.test(url)) {
    return { error: "Collez le lien d’avis donné par votre fiche Google (il commence par https://g.page/ ou https://search.google.com/)." };
  }
  const r = await call("owner_set_review_url", { p_est: p.data.est, p_url: url });
  revalidatePath(`/manager/${p.data.est}`, "layout");
  if (!r.ok) return { error: r.error };
  after(async () => { try { await syncAllPending(25_000); } catch (e) { console.error("[wallet] avis", e); } });
  return { ok: url ? "Lien d’avis enregistré. Il apparaît sur la carte de vos clients." : "Lien d’avis retiré." };
}

/**
 * Notification de proximité : l'adresse du commerce est convertie en position GPS (service public IGN),
 * puis écrite dans les cartes Wallet. Vide = retirée.
 */
export async function setLocation(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ est: uuid, address: z.string().trim().max(200), text: z.string().trim().max(80) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Adresse ou texte trop long." };
  const { est, address, text } = p.data;
  if (text && text.length < 3) return { error: "Le texte doit faire au moins 3 caractères, ou restez vide pour le texte par défaut." };
  let lat: number | null = null, lng: number | null = null, label = "";
  if (address) {
    if (address.length < 5) return { error: "Indiquez l’adresse complète : numéro, rue, ville." };
    try {
      const g = await geocodeAddress(address);
      if (!g || g.score < 0.5) return { error: "Adresse introuvable. Vérifiez le numéro, la rue et la ville." };
      lat = g.latitude; lng = g.longitude; label = g.label;
    } catch (e) {
      console.error("[geocodage]", e);
      return { error: "Le service d’adresses ne répond pas. Réessayez dans un instant." };
    }
  }
  const r = await call("owner_set_location", { p_est: est, p_address: label || null, p_lat: lat, p_lng: lng, p_text: text || null });
  revalidatePath(`/manager/${est}`, "layout");
  if (!r.ok) return { error: r.error };
  after(async () => { try { await syncAllPending(25_000); } catch (e) { console.error("[wallet] proximité", e); } });
  return { ok: label ? `Adresse enregistrée : ${label}. Les cartes Wallet de vos clients sont mises à jour.` : "Notification de proximité retirée." };
}

export async function cancelScheduled(estId: string, messageId: string): Promise<FormState> {
  if (!uuid.safeParse(estId).success || !uuid.safeParse(messageId).success) return { error: frenchError("not_found") };
  const r = await call("owner_cancel_scheduled", { p_est: estId, p_message: messageId });
  revalidatePath(`/manager/${estId}`, "layout");
  return r.ok ? { ok: "Message programmé annulé." } : { error: r.error };
}

// --- Mode comptoir (tablette partagée, code par employé) --------------------
export async function addCounterStaff(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ est: uuid, label: z.string().trim().min(1).max(40), pin: z.string().regex(/^[0-9]{4}$/) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Indiquez un prénom et un code de 4 chiffres." };
  if (/^(\d)\1{3}$/.test(p.data.pin) || ["1234", "4321", "0123"].includes(p.data.pin)) return { error: "Code trop facile à deviner. Choisissez 4 chiffres moins évidents." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("owner_counter_staff_add", { p_est: p.data.est, p_label: p.data.label, p_pin: p.data.pin });
  if (error) return { error: frenchError(errorCode(error.message)) };
  revalidatePath(`/manager/${p.data.est}`, "layout");
  return { ok: `Code ajouté pour ${p.data.label}.` };
}

export async function removeCounterStaff(estId: string, staffId: string): Promise<ActionResult> {
  if (!uuid.safeParse(estId).success || !uuid.safeParse(staffId).success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  const r = await call<null>("owner_counter_staff_remove", { p_est: estId, p_staff: staffId });
  revalidatePath(`/manager/${estId}`, "layout");
  return r;
}

export async function revokeCounterDevice(estId: string, deviceId: string): Promise<ActionResult> {
  if (!uuid.safeParse(estId).success || !uuid.safeParse(deviceId).success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  const r = await call<null>("owner_counter_device_revoke", { p_est: estId, p_device: deviceId });
  revalidatePath(`/manager/${estId}`, "layout");
  return r;
}

export async function createCounterPairing(estId: string, label: string): Promise<ActionResult<{ code: string; expires_in_seconds: number }>> {
  const p = z.object({ est: uuid, label: z.string().trim().max(40) }).safeParse({ est: estId, label });
  if (!p.success) return { ok: false, code: "invalid_input", error: frenchError("invalid_input") };
  return call("owner_counter_pairing", { p_est: p.data.est, p_label: p.data.label || null });
}

/** Relie l'appareil utilisé à l'instant, puis déconnecte le gérant : la tablette n'ouvre plus que le comptoir. */
export async function pairThisDevice(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ est: uuid, label: z.string().trim().max(40).optional() }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: frenchError("invalid_input") };
  const sb = await supabaseServer();
  const { data: pairing, error } = await sb.rpc("owner_counter_pairing", { p_est: p.data.est, p_label: p.data.label || null });
  if (error) return { error: frenchError(errorCode(error.message)) };
  const { data, error: e2 } = await sb.rpc("counter_pair", { p_code: (pairing as { code: string }).code });
  const token = (data as { token?: string } | null)?.token;
  if (e2 || !token) return { error: frenchError(errorCode(e2?.message)) };
  await setCounterToken(token);
  await sb.auth.signOut({ scope: "local" });
  redirect("/comptoir");
}

/** Première impression de l'affiche ou premier téléchargement du QR code : valide l'étape de démarrage. */
export async function markKit(estId: string): Promise<void> {
  if (!uuid.safeParse(estId).success) return;
  await call("owner_mark_kit", { p_est: estId });
  revalidatePath(`/manager/${estId}`, "layout");
}
