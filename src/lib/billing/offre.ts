import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Tarif annuel réservé à un établissement, en centimes. null = tarif public. Lève une erreur si la lecture échoue :
 *  mieux vaut une page de paiement indisponible qu'un prix faux. */
export async function lireOffre(sb: SupabaseClient, estId: string): Promise<number | null> {
  const { data, error } = await sb.from("billing_offers").select("yearly_cents").eq("establishment_id", estId).maybeSingle();
  if (error) throw new Error(`billing_offers: ${error.message}`);
  return data?.yearly_cents ?? null;
}

/** Ligne de paiement au tarif réservé. Prix créé à la volée sur le produit Cumul8 : il n'apparaît nulle part ailleurs. */
export async function ligneReservee(stripe: Stripe, priceYearly: string, yearlyCents: number): Promise<Stripe.Checkout.SessionCreateParams.LineItem> {
  const { product } = await stripe.prices.retrieve(priceYearly);
  return {
    quantity: 1,
    price_data: { currency: "eur", unit_amount: yearlyCents, recurring: { interval: "year" }, product: typeof product === "string" ? product : product.id },
  };
}

const MARQUE = "tarif_reserve";

/** Espace de facturation sans changement de formule : passer au tarif public ferait perdre le tarif réservé. */
export async function portailReserve(stripe: Stripe): Promise<string> {
  const { data } = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
  const deja = data.find((c) => c.metadata?.cumul8 === MARQUE);
  if (deja) return deja.id;
  const cree = await stripe.billingPortal.configurations.create({
    metadata: { cumul8: MARQUE },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["name", "email", "address", "phone"] },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      subscription_update: { enabled: false },
    },
  });
  return cree.id;
}
