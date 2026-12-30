"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";

type R = { ok: true } | { ok: false; error: string };
const uuid = z.string().uuid();

async function call(fn: string, args: Record<string, unknown>): Promise<R> {
  const sb = await supabaseServer();
  const { error } = await sb.rpc(fn, args);
  revalidatePath("/admin");
  revalidatePath("/controle", "layout");
  return error ? { ok: false, error: frenchError(errorCode(error.message)) } : { ok: true };
}

/** Démarre l'enrôlement TOTP : renvoie le QR (SVG data URL) et le secret à saisir dans l'application d'authentification. */
export async function mfaEnroll(): Promise<{ ok: true; factorId: string; qr: string; secret: string } | { ok: false; error: string }> {
  const sb = await supabaseServer();
  const { data: factors } = await sb.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) if (f.status === "unverified") await sb.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `Cumul8 ${Date.now()}` });
  if (error) return { ok: false, error: "Impossible de démarrer la vérification en deux étapes." };
  return { ok: true, factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function mfaVerify(factorId: string | null, code: string): Promise<R> {
  const sb = await supabaseServer();
  let id = factorId;
  if (!id) {
    const { data } = await sb.auth.mfa.listFactors();
    id = data?.totp.find((f) => f.status === "verified")?.id ?? null;
  }
  if (!id || !/^\d{6}$/.test(code)) return { ok: false, error: "Code à 6 chiffres attendu." };
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: id, code });
  if (error) return { ok: false, error: "Code incorrect ou expiré." };
  revalidatePath("/admin");
  revalidatePath("/controle", "layout");
  return { ok: true };
}

export async function setEstablishmentStatus(est: string, status: "active" | "disabled", reason: string): Promise<R> {
  if (!uuid.safeParse(est).success) return { ok: false, error: frenchError("invalid_input") };
  return call("admin_set_establishment_status", { p_est: est, p_status: status, p_reason: reason });
}

/** Tarif annuel réservé à un seul commerce, en centimes ; null le retire. */
export async function setBillingOffer(est: string, yearlyCents: number | null): Promise<R> {
  if (!uuid.safeParse(est).success || !z.number().int().min(100).max(19900).nullable().safeParse(yearlyCents).success) return { ok: false, error: "Montant attendu : entre 1 et 199 € par an." };
  return call("admin_set_billing_offer", { p_est: est, p_yearly_cents: yearlyCents });
}

export async function assignDemoRequest(request: string, sales: string): Promise<R> {
  if (!uuid.safeParse(request).success || !uuid.safeParse(sales).success) return { ok: false, error: frenchError("invalid_input") };
  return call("admin_assign_demo_request", { p_request: request, p_sales: sales });
}

export async function grantSales(_: { ok?: string; error?: string } | undefined, form: FormData) {
  const email = z.string().trim().email().safeParse(form.get("email"));
  if (!email.success) return { error: "Email invalide." };
  const r = await call("admin_grant_sales", { p_email: email.data });
  return r.ok ? { ok: "Rôle commercial attribué." } : { error: r.error === frenchError("not_found") ? "Aucun compte confirmé avec cet email : la personne doit d'abord créer son compte." : r.error };
}

export async function revokeSales(user: string): Promise<R> {
  if (!uuid.safeParse(user).success) return { ok: false, error: frenchError("invalid_input") };
  return call("admin_revoke_sales", { p_user: user });
}
