import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import type { Accueil } from "@/lib/demarrage";
import { lireOffre } from "@/lib/billing/offre";
import { billingConfig } from "@/lib/billing/server";
import type { SituationEssai } from "@/lib/essai";

export type Abonnement = { plan: "monthly" | "yearly"; stripe_status: string; current_period_end: string | null; cancel_at_period_end: boolean };

/** Qui est connecté, et à quel titre, pour cet établissement. Partagé entre la mise en page et la page (une seule lecture). */
export const chargerMembre = cache(async (id: string) => {
  const { sb, user } = await currentUser();
  if (!user) return { sb, user: null, role: null, est: null, prenom: null };
  if (!/^[0-9a-f-]{36}$/.test(id)) return { sb, user, role: null, est: null, prenom: null };
  const [{ data: me }, { data: est }, { data: profil }] = await Promise.all([
    sb.from("memberships").select("role").eq("establishment_id", id).eq("user_id", user.id).is("revoked_at", null).maybeSingle(),
    sb.from("establishments").select("*").eq("id", id).maybeSingle(),
    sb.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
  ]);
  return { sb, user, role: (me?.role ?? null) as "owner" | "staff" | null, est, prenom: (profil?.display_name as string | null) || null };
});

/** Pages réservées au gérant : l'employé est renvoyé au scanner, comme avant. */
export async function exigerGerant(id: string) {
  const m = await chargerMembre(id);
  if (!m.user) redirect(`/connexion?suite=/manager/${id}`);
  if (!m.est) notFound();
  if (m.role !== "owner") redirect(`/manager/${id}/scan`);
  return { ...m, user: m.user, est: m.est };
}

/** Chiffres réels du tableau de bord ; null si la base ne répond pas (jamais de chiffre de remplacement). */
export const chargerAccueil = cache(async (id: string): Promise<Accueil | null> => {
  const { sb } = await chargerMembre(id);
  const { data, error } = await sb.rpc("owner_home", { p_est: id });
  if (error) { console.error("[espace] owner_home", error.message); return null; }
  return data as Accueil;
});

export const chargerAbonnement = cache(async (id: string): Promise<Abonnement | null> => {
  const { sb } = await chargerMembre(id);
  const { data } = await sb.from("billing_subscriptions").select("plan, stripe_status, current_period_end, cancel_at_period_end").eq("establishment_id", id).maybeSingle();
  return data as Abonnement | null;
});

/** Tarif annuel réservé à cet établissement (centimes), ou null. */
export const chargerOffre = cache(async (id: string) => lireOffre((await chargerMembre(id)).sb, id));

export async function situationEssai(id: string): Promise<SituationEssai | null> {
  const [{ est }, a] = await Promise.all([chargerMembre(id), chargerAccueil(id)]);
  if (!est) return null;
  return {
    statut: est.status, abonnement: est.subscription_status, finEssai: est.trial_ends_at ? new Date(est.trial_ends_at) : null,
    clients: a?.clients ?? 0, revenus: a?.revenus ?? 0, joursConserves: billingConfig.trialPreserved,
  };
}

/** Âge d'une date en jours (0 si absente). */
export const joursDepuis = (iso: string | null) => (iso ? (Date.now() - Date.parse(iso)) / 86_400_000 : 0);
/** Date d'il y a n jours. */
export const ilYaJours = (n: number) => new Date(Date.now() - n * 86_400_000);
