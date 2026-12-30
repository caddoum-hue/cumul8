"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/lib/supabase/server";
import { billingConfig, billingReady, stripe } from "@/lib/billing/server";
import { ligneReservee, lireOffre, portailReserve } from "@/lib/billing/offre";
import { SITE_URL } from "@/lib/env";
import { ABONNEMENT_FINI, premierPrelevement } from "@/lib/essai";

async function requireOwner(estId: string) {
  if (!z.string().uuid().safeParse(estId).success) throw new Error("invalid_input");
  const { sb, user } = await currentUser();
  if (!user) throw new Error("not_authenticated");
  const { data } = await sb.from("memberships").select("role").eq("establishment_id", estId).eq("user_id", user.id).is("revoked_at", null).maybeSingle();
  if (data?.role !== "owner") throw new Error("forbidden");
  return { sb, user };
}

export type EtatPaiement = { error: string } | undefined;
const INDISPONIBLE = "La page de paiement ne s’ouvre pas pour le moment. Rien n’a été prélevé. Réessayez dans un instant, ou écrivez-nous à contact@getcumul8.com.";

/** Le gérant choisit explicitement de souscrire. Prix fixés côté serveur, jamais par le navigateur. */
export async function startCheckout(_: EtatPaiement, form: FormData): Promise<EtatPaiement> {
  const estId = String(form.get("est"));
  const plan = form.get("plan") === "yearly" ? "yearly" : "monthly";
  if (!billingReady()) return { error: INDISPONIBLE };
  const { sb, user } = await requireOwner(estId);
  // Jours gratuits conservés : premier prélèvement à la fin de l'essai. Et jamais deux abonnements pour un commerce.
  let debut: Date | null = null;
  if (billingConfig.trialPreserved) {
    const [{ data: est }, { data: sub }] = await Promise.all([
      sb.from("establishments").select("trial_ends_at").eq("id", estId).maybeSingle(),
      sb.from("billing_subscriptions").select("stripe_status").eq("establishment_id", estId).maybeSingle(),
    ]);
    if (sub && !ABONNEMENT_FINI.includes(sub.stripe_status)) redirect(`/manager/${estId}/abonnement`);
    debut = premierPrelevement(est?.trial_ends_at ? new Date(est.trial_ends_at) : null, true);
  }
  let url: string | null = null;
  try {
    // Un tarif réservé remplace toujours le tarif public ; s'il a été retiré entre-temps, on ne facture pas 199 € à la place.
    const reserve = await lireOffre(sb, estId);
    if (!reserve && form.get("plan") === "reserve") return { error: "Ce tarif n’est plus disponible. Rechargez la page, ou écrivez-nous à contact@getcumul8.com." };
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [reserve ? await ligneReservee(stripe(), billingConfig.priceYearly, reserve)
        : { price: plan === "yearly" ? billingConfig.priceYearly : billingConfig.priceMonthly, quantity: 1 }],
      client_reference_id: estId,
      customer_email: user.email,
      subscription_data: { metadata: { establishment_id: estId }, ...(debut ? { trial_end: Math.ceil(debut.getTime() / 1000) } : {}) },
      metadata: { establishment_id: estId },
      // Le retour ne vaut pas activation : seul le webhook signé met à jour l'abonnement.
      success_url: `${SITE_URL}/manager/${estId}/abonnement?retour=1`,
      cancel_url: `${SITE_URL}/manager/${estId}/abonnement`,
    });
    url = session.url;
  } catch (e) {
    console.error("[stripe] checkout", e);
  }
  if (!url) return { error: INDISPONIBLE };
  redirect(url);
}

export async function openPortal(_: EtatPaiement, form: FormData): Promise<EtatPaiement> {
  const estId = String(form.get("est"));
  if (!billingReady()) return { error: INDISPONIBLE };
  const { sb } = await requireOwner(estId);
  const { data } = await sb.from("billing_subscriptions").select("stripe_customer_id").eq("establishment_id", estId).maybeSingle();
  if (!data) return { error: "Aucun abonnement à gérer pour cet établissement." };
  let url: string | null = null;
  try {
    const configuration = (await lireOffre(sb, estId)) ? await portailReserve(stripe()) : undefined;
    url = (await stripe().billingPortal.sessions.create({ customer: data.stripe_customer_id, configuration, return_url: `${SITE_URL}/manager/${estId}/abonnement` })).url;
  } catch (e) {
    console.error("[stripe] portail", e);
  }
  if (!url) return { error: "Votre espace de facturation ne s’ouvre pas pour le moment. Réessayez dans un instant, ou écrivez-nous à contact@getcumul8.com." };
  redirect(url);
}
