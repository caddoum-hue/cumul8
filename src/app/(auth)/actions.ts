"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import { estCanal, nettoyerCampagne, nettoyerCode } from "@/lib/mesure";

export type FormState = { error?: string; ok?: string } | undefined;

const safeNext = (v: unknown) => (typeof v === "string" && /^\/[a-zA-Z0-9/_-]*$/.test(v) ? v : "/manager");
const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(10, "Mot de passe : 10 caractères minimum.").max(128);

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email, password, name: z.string().trim().max(80) }).safeParse({
    email: form.get("email"), password: form.get("password"), name: form.get("name") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Informations invalides." };
  // Canal d'acquisition déclaré (facultatif) : copié dans le profil par la base, valeurs revérifiées là-bas.
  const canal = form.get("acq_canal");
  const acq = estCanal(canal)
    ? { acq_canal: canal, acq_code: nettoyerCode(form.get("acq_code")), acq_campagne: nettoyerCampagne(form.get("acq_campagne")) }
    : {};
  const sb = await supabaseServer();
  const { error } = await sb.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: `${SITE_URL}/auth/confirm?suite=/manager`, data: { display_name: parsed.data.name, ...acq } },
  });
  // Réponse identique que l'adresse existe ou non (pas d'énumération de comptes).
  if (error && !/registered|exists/i.test(error.message)) return { error: "Inscription impossible pour le moment. Réessayez." };
  return { ok: "Vérifiez votre boîte mail : un lien de confirmation vous a été envoyé." };
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1).max(128) }).safeParse({
    email: form.get("email"), password: form.get("password"),
  });
  if (!parsed.success) return { error: "Email ou mot de passe incorrect." };
  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithPassword(parsed.data);
  if (error) {
    if (/confirm/i.test(error.message)) return { error: "Confirmez d'abord votre adresse email (lien reçu par email)." };
    return { error: "Email ou mot de passe incorrect." };
  }
  redirect(safeNext(form.get("suite")));
}

export async function signOut() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/connexion");
}

export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: "Adresse email invalide." };
  const sb = await supabaseServer();
  await sb.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${SITE_URL}/auth/confirm?suite=/compte/mot-de-passe` });
  return { ok: "Si un compte existe pour cette adresse, un lien de réinitialisation vient d'être envoyé." };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { error: "Lien expiré. Recommencez la procédure." };
  const { error } = await sb.auth.updateUser({ password: parsed.data });
  if (error) return { error: "Impossible de changer le mot de passe. Choisissez-en un autre." };
  // Déconnecte les autres sessions après un changement de mot de passe.
  await sb.auth.signOut({ scope: "others" });
  redirect("/manager");
}
