"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/lib/supabase/server";
import { billingConfig, billingReady, stripe } from "@/lib/billing/server";
import { SITE_URL } from "@/lib/env";

async function requireOwner(estId: string) {
  if (!z.string().uuid().safeParse(estId).success) throw new Error("invalid_input");
  const { sb, user } = await currentUser();
  if (!user) throw new Error("not_authenticated");
  const { data } = await sb.from("memberships").select("role").eq("establishment_id", estId).eq("user_id", user.id).is("revoked_at", null).maybeSingle();
  if (data?.role !== "owner") throw new Error("forbidden");
  return { sb, user };
}

/** Le gérant choisit explicitement de souscrire. Prix fixés côté serveur, jamais par le navigateur. */
export async function startCheckout(form: FormData) {
  const estId = String(form.get("est"));
  const plan = form.get("plan") === "yearly" ? "yearly" : "monthly";
  if (!billingReady()) throw new Error("billing_disabled");
  const { user } = await requireOwner(estId);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: plan === "yearly" ? billingConfig.priceYearly : billingConfig.priceMonthly, quantity: 1 }],
    client_reference_id: estId,
    customer_email: user.email,
    subscription_data: { metadata: { establishment_id: estId } },
    metadata: { establishment_id: estId },
    // Le retour ne vaut pas activation : seul le webhook signé met à jour l'abonnement.
    success_url: `${SITE_URL}/manager/${estId}?abonnement=retour`,
    cancel_url: `${SITE_URL}/manager/${estId}`,
  });
  redirect(session.url!);
}

export async function openPortal(form: FormData) {
  const estId = String(form.get("est"));
  if (!billingReady()) throw new Error("billing_disabled");
  const { sb } = await requireOwner(estId);
  const { data } = await sb.from("billing_subscriptions").select("stripe_customer_id").eq("establishment_id", estId).maybeSingle();
  if (!data) throw new Error("not_found");
  const portal = await stripe().billingPortal.sessions.create({ customer: data.stripe_customer_id, return_url: `${SITE_URL}/manager/${estId}` });
  redirect(portal.url);
}
