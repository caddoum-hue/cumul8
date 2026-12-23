import "server-only";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

// Variables serveur uniquement (jamais NEXT_PUBLIC_). Absentes : la facturation reste masquée.
export const billingConfig = {
  enabled: process.env.BILLING_ENABLED === "true",
  secretKey: process.env.STRIPE_SECRET_KEY ?? "",
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  priceMonthly: process.env.STRIPE_PRICE_MONTHLY ?? "",
  priceYearly: process.env.STRIPE_PRICE_YEARLY ?? "",
  /** Premier prélèvement à la fin de l'essai (jours gratuits conservés). Éteint par défaut : prélèvement immédiat, comme avant. */
  trialPreserved: process.env.BILLING_TRIAL_PRESERVED === "true",
};

export const billingReady = () =>
  billingConfig.enabled && /^(sk|rk)_/.test(billingConfig.secretKey) && Boolean(billingConfig.priceMonthly && billingConfig.priceYearly);

export const stripe = () => new Stripe(billingConfig.secretKey);

/** Client « service » réservé au webhook Stripe (aucune autre utilisation). */
export function billingDb() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
