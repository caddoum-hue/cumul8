"use server";
import { z } from "zod";
import { supabasePublic } from "@/lib/supabase/server";
import { getCardSecret, setCardSecret } from "@/lib/card-cookie";
import { errorCode, frenchError } from "@/lib/errors";
import type { CardState } from "@/lib/types";

const slugSchema = z.string().regex(/^[a-z0-9-]{3,48}$/);
type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export async function createCard(slug: string): Promise<Result<{ recovery_code: string; access_secret: string }>> {
  const s = slugSchema.safeParse(slug);
  if (!s.success) return { ok: false, error: frenchError("not_found") };
  const existing = await getCardSecret(s.data);
  if (existing) {
    const { error } = await supabasePublic().rpc("card_view", { p_access_secret: existing });
    if (!error) return { ok: false, error: "Vous avez déjà une carte sur ce navigateur." };
  }
  const { data, error } = await supabasePublic().rpc("create_card", { p_slug: s.data });
  if (error) return { ok: false, error: frenchError(errorCode(error.message)) };
  await setCardSecret(s.data, data.access_secret);
  return { ok: true, data: { recovery_code: data.recovery_code, access_secret: data.access_secret } };
}

/** Rafraîchit l'état sans renouveler le QR (suivi en direct du tampon). */
export async function pollCard(slug: string): Promise<Result<CardState>> {
  const secret = await getCardSecret(slug);
  if (!secret) return { ok: false, error: frenchError("card_not_found") };
  const { data, error } = await supabasePublic().rpc("card_view", { p_access_secret: secret, p_new_scan: false });
  if (error) return { ok: false, error: frenchError(errorCode(error.message)) };
  return { ok: true, data };
}

export async function issueShortCode(slug: string): Promise<Result<{ code: string; expires_in_seconds: number }>> {
  const secret = await getCardSecret(slug);
  if (!secret) return { ok: false, error: frenchError("card_not_found") };
  const { data, error } = await supabasePublic().rpc("card_issue_short_code", { p_access_secret: secret });
  if (error) return { ok: false, error: frenchError(errorCode(error.message)) };
  return { ok: true, data };
}

export async function recoverCard(slug: string, code: string): Promise<Result<{ recovery_code: string; access_secret: string }>> {
  const s = slugSchema.safeParse(slug);
  const c = z.string().trim().min(8).max(40).safeParse(code);
  if (!s.success || !c.success) return { ok: false, error: frenchError("code_invalid") };
  const { data, error } = await supabasePublic().rpc("recover_card", { p_slug: s.data, p_recovery_code: c.data });
  if (error) return { ok: false, error: frenchError(errorCode(error.message)) };
  if (data?.error) return { ok: false, error: frenchError(data.error) };
  await setCardSecret(s.data, data.access_secret);
  return { ok: true, data: { recovery_code: data.recovery_code, access_secret: data.access_secret } };
}

/** Lien privé /carte#k=... : le secret est transmis en POST, jamais dans l'URL. */
export async function claimCard(secret: string): Promise<Result<{ slug: string }>> {
  const s = z.string().regex(/^[A-Za-z0-9_-]{40,64}$/).safeParse(secret);
  if (!s.success) return { ok: false, error: frenchError("card_not_found") };
  const { data, error } = await supabasePublic().rpc("card_view", { p_access_secret: s.data, p_new_scan: false });
  if (error) return { ok: false, error: frenchError(errorCode(error.message)) };
  await setCardSecret(data.establishment.slug, s.data);
  return { ok: true, data: { slug: data.establishment.slug } };
}

export type CardProfile = { first_name: string | null; birth_day: number | null; birth_month: number | null; email?: string | null; phone?: string | null; optin?: boolean };

/** Prénom, email, téléphone et anniversaire facultatifs, donnés par le client lui-même (tout est visible par le commerce, sauf l’anniversaire). */
export async function saveProfile(slug: string, input: { first_name: string; day: string; month: string; email: string; phone: string; optin: boolean }): Promise<Result<CardProfile>> {
  const s = slugSchema.safeParse(slug);
  const p = z.object({
    first_name: z.string().trim().max(40),
    email: z.union([z.literal(""), z.string().trim().max(254).email()]),
    phone: z.string().trim().max(30),
    optin: z.boolean(),
    day: z.union([z.literal(""), z.coerce.number().int().min(1).max(31)]),
    month: z.union([z.literal(""), z.coerce.number().int().min(1).max(12)]),
  }).safeParse(input);
  if (!s.success || !p.success) return { ok: false, error: p.error?.issues.some((i) => i.path[0] === "email") ? "Vérifiez votre email." : "Vérifiez vos informations." };
  const { first_name, day, month, email, phone, optin } = p.data;
  if ((day === "") !== (month === "")) return { ok: false, error: "Indiquez le jour et le mois, ou aucun des deux." };
  if (phone && !/^\+?\d{8,15}$/.test(phone.replace(/[\s().-]/g, ""))) return { ok: false, error: "Vérifiez votre numéro de téléphone." };
  if (!first_name && day === "" && !email && !phone) return { ok: false, error: "Remplissez au moins une information." };
  const secret = await getCardSecret(s.data);
  if (!secret) return { ok: false, error: frenchError("card_not_found") };
  const { data, error } = await supabasePublic().rpc("card_profile_set", {
    p_access_secret: secret, p_first_name: first_name || null, p_day: day === "" ? null : day, p_month: month === "" ? null : month,
    p_share: true, // les formulaires annoncent que le commerce verra ces informations
    p_email: email || null, p_phone: phone || null, p_optin: optin,
  });
  if (error) {
    const code = errorCode(error.message);
    return { ok: false, error: code === "invalid_input" ? "Vérifiez votre prénom (lettres uniquement), vos coordonnées et votre date." : frenchError(code) };
  }
  return { ok: true, data };
}

export async function deleteProfile(slug: string): Promise<Result<null>> {
  const s = slugSchema.safeParse(slug);
  if (!s.success) return { ok: false, error: frenchError("card_not_found") };
  const secret = await getCardSecret(s.data);
  if (!secret) return { ok: false, error: frenchError("card_not_found") };
  const { error } = await supabasePublic().rpc("card_profile_delete", { p_access_secret: secret });
  if (error) return { ok: false, error: frenchError(errorCode(error.message)) };
  return { ok: true, data: null };
}
