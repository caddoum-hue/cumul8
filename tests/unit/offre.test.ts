import { describe, it, expect, vi } from "vitest";
import type Stripe from "stripe";
import { ligneReservee, portailReserve } from "@/lib/billing/offre";

describe("tarif réservé", () => {
  it("facture le montant annuel exact, sur le produit Cumul8", async () => {
    const stripe = { prices: { retrieve: vi.fn(async () => ({ product: "prod_1" })) } } as unknown as Stripe;
    expect(await ligneReservee(stripe, "price_an", 11988)).toEqual({
      quantity: 1, price_data: { currency: "eur", unit_amount: 11988, recurring: { interval: "year" }, product: "prod_1" },
    });
  });

  it("ouvre un portail sans changement de formule, créé une seule fois", async () => {
    const configs: Record<string, unknown>[] = [{ id: "bpc_public", metadata: {} }];
    const create = vi.fn(async (p: Record<string, unknown>) => { const c = { id: "bpc_reserve", ...p }; configs.push(c); return c; });
    const stripe = { billingPortal: { configurations: { list: async () => ({ data: configs }), create } } } as unknown as Stripe;
    expect(await portailReserve(stripe)).toBe("bpc_reserve");
    expect(await portailReserve(stripe)).toBe("bpc_reserve");
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toMatchObject({ features: { subscription_update: { enabled: false }, subscription_cancel: { enabled: true, mode: "at_period_end" } } });
  });
});
