import { describe, it, expect, beforeAll } from "vitest";
import Stripe from "stripe";
import { admin, newAdmin, newEstablishment, newUser, rpc, sql } from "./helpers";
import { handleStripeWebhook } from "@/lib/billing/webhook";

// Aucun appel réseau à Stripe : signatures générées localement avec un secret de test.
const SECRET = "whsec_test_local_cumul8";
const stripe = new Stripe("sk_test_local_cumul8");
const RUN = Math.random().toString(36).slice(2, 8); // identifiants uniques par exécution

function sign(payload: string) {
  return stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
}

function subEvent(id: string, type: string, created: number, est: string, status: string, interval: "month" | "year") {
  return JSON.stringify({
    id, object: "event", type, created, api_version: "2026-11-18.endive",
    data: { object: { id: `sub_test_${RUN}`, object: "subscription", customer: `cus_test_${RUN}`, status, cancel_at_period_end: false,
      metadata: { establishment_id: est },
      items: { data: [{ price: { recurring: { interval } }, current_period_end: created + 30 * 86400 }] } } },
  });
}

const send = (payload: string, sig = sign(payload)) => handleStripeWebhook(payload, sig, { secret: SECRET, stripe, db: admin });

describe("webhook Stripe (mode test, hors ligne)", () => {
  let est: { id: string; slug: string };
  beforeAll(async () => {
    const owner = await newUser("billing");
    est = await newEstablishment(owner.client);
  });

  it("refuse une signature absente ou invalide", async () => {
    const p = subEvent(`evt_bad_${RUN}`, "customer.subscription.updated", 1000, est.id, "active", "month");
    expect((await handleStripeWebhook(p, null, { secret: SECRET, stripe, db: admin })).status).toBe(400);
    expect((await send(p, sign(p).replace(/v1=\w+/, "v1=deadbeef"))).status).toBe(400);
    expect((await send(p + " ", sign(p))).status).toBe(400); // corps modifié
    const s = await sql<{ subscription_status: string }>("select subscription_status from public.establishments where id=$1", [est.id]);
    expect(s[0].subscription_status).toBe("none");
  });

  it("active, déduplique, ignore les événements en retard, gère l'impayé et l'annulation", async () => {
    const t = Math.floor(Date.now() / 1000);
    const created = subEvent(`evt_1_${RUN}`, "customer.subscription.created", t, est.id, "active", "month");
    expect((await send(created)).result).toBe("applied");
    expect((await send(created)).result).toBe("doublon ignoré");
    // Un événement plus ancien arrivé après coup ne doit pas écraser l'état.
    expect((await send(subEvent(`evt_0_${RUN}`, "customer.subscription.updated", t - 100, est.id, "incomplete", "month"))).result).toBe("stale");
    let s = await sql<{ subscription_status: string }>("select subscription_status from public.establishments where id=$1", [est.id]);
    expect(s[0].subscription_status).toBe("active");
    await send(subEvent(`evt_2_${RUN}`, "customer.subscription.updated", t + 10, est.id, "past_due", "month"));
    s = await sql("select subscription_status from public.establishments where id=$1", [est.id]);
    expect(s[0].subscription_status).toBe("past_due");
    // Changement de formule vers l'annuel.
    await send(subEvent(`evt_3_${RUN}`, "customer.subscription.updated", t + 20, est.id, "active", "year"));
    const b = await sql<{ plan: string }>("select plan from public.billing_subscriptions where establishment_id=$1", [est.id]);
    expect(b[0].plan).toBe("yearly");
    const a = await newAdmin();
    const ov = await rpc<any>(a.client, "admin_overview");
    expect(ov.mrr_cents).toBeGreaterThanOrEqual(1658); // 199 € / 12
    await send(subEvent(`evt_4_${RUN}`, "customer.subscription.deleted", t + 30, est.id, "canceled", "year"));
    s = await sql("select subscription_status from public.establishments where id=$1", [est.id]);
    expect(s[0].subscription_status).toBe("canceled");
  });

  it("abonnement pris pendant l'essai : accès ouvert, compté comme payant seulement au premier prélèvement", async () => {
    const autre = await newEstablishment((await newUser("billing-essai")).client);
    const a = await newAdmin();
    const vue = () => rpc<any>(a.client, "admin_overview");
    const t = Math.floor(Date.now() / 1000);
    const ev = (n: string, dt: number, status: string) => subEvent(`evt_t${n}_${RUN}`, "customer.subscription.updated", t + dt, autre.id, status, "month")
      .replaceAll(`sub_test_${RUN}`, `sub_essai_${RUN}`).replaceAll(`cus_test_${RUN}`, `cus_essai_${RUN}`);
    const avant = await vue();
    expect((await send(ev("1", 0, "trialing"))).result).toBe("applied");
    const s = await sql<{ subscription_status: string }>("select subscription_status from public.establishments where id=$1", [autre.id]);
    expect(s[0].subscription_status).toBe("active");
    const essai = await vue();
    expect(essai.mrr_cents).toBe(avant.mrr_cents);
    expect(essai.subscriptions_active).toBe(avant.subscriptions_active);
    expect(essai.subscriptions_scheduled).toBe(avant.subscriptions_scheduled + 1);
    await send(ev("2", 10, "active"));
    const paye = await vue();
    expect(paye.mrr_cents).toBe(avant.mrr_cents + 1990);
    expect(paye.subscriptions_scheduled).toBe(avant.subscriptions_scheduled);
    await send(ev("3", 20, "canceled"));
  });

  it("tarif réservé : admin seulement, lu par le seul gérant concerné, compté au vrai prix dans le MRR", async () => {
    const [reserve, voisin] = [await newUser("billing-reserve"), await newUser("billing-voisin")];
    const lui = await newEstablishment(reserve.client);
    await newEstablishment(voisin.client);
    const a = await newAdmin();
    const poser = (c: typeof a.client, cents: number | null) => c.rpc("admin_set_billing_offer", { p_est: lui.id, p_yearly_cents: cents });
    const lire = async (c: typeof a.client) => (await c.from("billing_offers").select("yearly_cents").eq("establishment_id", lui.id)).data;

    expect((await poser(reserve.client, 100)).error).not.toBeNull();
    expect((await reserve.client.from("billing_offers").insert({ establishment_id: lui.id, yearly_cents: 100 })).error).not.toBeNull();
    expect((await poser(a.client, 50)).error!.message).toContain("invalid_input");
    expect((await poser(a.client, 11988)).error).toBeNull();
    expect((await reserve.client.from("billing_offers").update({ yearly_cents: 100 }).eq("establishment_id", lui.id)).error).not.toBeNull();
    expect(await lire(reserve.client)).toEqual([{ yearly_cents: 11988 }]);
    expect(await lire(voisin.client)).toEqual([]);
    expect(await lire(admin)).toEqual([{ yearly_cents: 11988 }]);

    const avant = await rpc<any>(a.client, "admin_overview");
    const t = Math.floor(Date.now() / 1000);
    const ev = (n: string, dt: number, status: string) => subEvent(`evt_r${n}_${RUN}`, "customer.subscription.updated", t + dt, lui.id, status, "year")
      .replaceAll(`sub_test_${RUN}`, `sub_reserve_${RUN}`).replaceAll(`cus_test_${RUN}`, `cus_reserve_${RUN}`);
    await send(ev("1", 0, "active"));
    expect((await rpc<any>(a.client, "admin_overview")).mrr_cents).toBe(avant.mrr_cents + 999);
    // Abonnement en cours : le tarif est figé, il ne peut être ni changé ni retiré par erreur.
    expect((await poser(a.client, null)).error!.message).toContain("already_subscribed");
    // Après résiliation, il retrouve son tarif s'il revient.
    await send(ev("2", 10, "canceled"));
    expect(await lire(reserve.client)).toEqual([{ yearly_cents: 11988 }]);
    expect((await poser(a.client, null)).error).toBeNull();
    expect(await lire(reserve.client)).toEqual([]);
  });

  it("enregistre paiement et remboursement une seule fois", async () => {
    const t = Math.floor(Date.now() / 1000);
    const paid = JSON.stringify({ id: `evt_inv_${RUN}`, object: "event", type: "invoice.paid", created: t,
      data: { object: { id: `in_test_${RUN}`, object: "invoice", amount_paid: 1990, currency: "eur", status_transitions: { paid_at: t },
        parent: { subscription_details: { metadata: { establishment_id: est.id } } } } } });
    await send(paid);
    await send(paid);
    const refund = JSON.stringify({ id: `evt_ref_${RUN}`, object: "event", type: "charge.refunded", created: t + 5,
      data: { object: { id: "ch_1", object: "charge", amount_refunded: 1990, invoice: `in_test_${RUN}` } } });
    await send(refund);
    const rows = await sql("select amount_paid_cents, amount_refunded_cents from public.billing_payments where id=$1", [`in_test_${RUN}`]);
    expect(rows).toEqual([{ amount_paid_cents: 1990, amount_refunded_cents: 1990 }]);
  });

  it("les fonctions de facturation ne sont pas appelables par un utilisateur", async () => {
    const u = await newUser("billing-intrus");
    const { error } = await u.client.rpc("billing_apply_subscription", { p_est: est.id, p_customer: "x", p_subscription: "y", p_plan: "monthly", p_status: "active", p_period_end: null, p_cancel_at_period_end: false, p_event_created: new Date().toISOString() });
    expect(error).not.toBeNull();
  });
});
