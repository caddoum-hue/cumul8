import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";

export type WebhookOutcome = { status: number; result: string };

function planOf(sub: Stripe.Subscription): "monthly" | "yearly" {
  const interval = sub.items.data[0]?.price?.recurring?.interval;
  return interval === "year" ? "yearly" : "monthly";
}

function periodEnd(sub: Stripe.Subscription): string | null {
  const end = sub.items.data[0]?.current_period_end;
  return end ? new Date(end * 1000).toISOString() : null;
}

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id ?? null);

/**
 * Traite un webhook Stripe : signature vérifiée sur le corps brut, déduplication par identifiant d'événement,
 * protection contre le désordre (horodatage de l'événement), états appliqués côté base uniquement.
 */
export async function handleStripeWebhook(
  rawBody: string, signature: string | null, deps: { secret: string; stripe: Stripe; db: SupabaseClient },
): Promise<WebhookOutcome> {
  if (!signature) return { status: 400, result: "signature manquante" };
  let event: Stripe.Event;
  try {
    event = await deps.stripe.webhooks.constructEventAsync(rawBody, signature, deps.secret);
  } catch {
    return { status: 400, result: "signature invalide" };
  }
  const created = new Date(event.created * 1000).toISOString();

  // Traitement d'abord, puis enregistrement de l'événement : un échec laisse Stripe réessayer.
  const { data: already } = await deps.db.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (already) return { status: 200, result: "doublon ignoré" };

  let result = "ignoré";
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      const est = sub.metadata?.establishment_id;
      if (!est) { result = "sans établissement"; break; }
      const { data, error } = await deps.db.rpc("billing_apply_subscription", {
        p_est: est, p_customer: idOf(sub.customer), p_subscription: sub.id, p_plan: planOf(sub),
        p_status: event.type === "customer.subscription.deleted" ? "canceled" : sub.status,
        p_period_end: periodEnd(sub), p_cancel_at_period_end: sub.cancel_at_period_end, p_event_created: created,
      });
      if (error) return { status: 500, result: "erreur base" };
      result = String(data);
      break;
    }
    case "invoice.paid": {
      const inv = event.data.object;
      const est = inv.parent?.subscription_details?.metadata?.establishment_id ?? inv.metadata?.establishment_id ?? null;
      const { error } = await deps.db.rpc("billing_record_payment", {
        p_invoice: inv.id, p_est: est, p_amount: inv.amount_paid, p_currency: inv.currency,
        p_paid_at: new Date((inv.status_transitions?.paid_at ?? event.created) * 1000).toISOString(),
      });
      if (error) return { status: 500, result: "erreur base" };
      result = "paiement enregistré";
      break;
    }
    case "invoice.payment_failed":
      // L'état « impayé » arrive par customer.subscription.updated (status past_due) : rien à inventer ici.
      result = "échec de paiement noté";
      break;
    case "charge.refunded": {
      const ch = event.data.object as Stripe.Charge & { invoice?: string | { id: string } | null };
      const invoice = idOf(ch.invoice ?? null);
      if (invoice) {
        const { error } = await deps.db.rpc("billing_record_refund", { p_invoice: invoice, p_refunded: ch.amount_refunded });
        if (error) return { status: 500, result: "erreur base" };
      }
      result = "remboursement noté";
      break;
    }
  }
  await deps.db.rpc("billing_record_event", { p_id: event.id, p_type: event.type, p_created: created });
  return { status: 200, result };
}
