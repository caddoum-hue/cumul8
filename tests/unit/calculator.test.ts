import { describe, expect, it } from "vitest";
import { DEFAULT_INPUT, simulate } from "@/lib/calculator";
import { PRICES, yearlySavingCents } from "@/lib/pricing";

describe("calculateur (cas obligatoire du cahier des charges)", () => {
  it("N=200, X=15, P=8, M=4, S=8, C=0,80, A=19,90, B=0", () => {
    const r = simulate(DEFAULT_INPUT);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.extraRevenue).toBe(120);
    expect(r.rewardsCost).toBe(21.5);
    expect(r.gain).toBe(18.6);
    expect(r.breakEvenExtraPurchases).toBe(11);
  });
  it("X=0 : perte de 39,90 €", () => {
    const r = simulate({ ...DEFAULT_INPUT, X: 0 });
    expect(r.ok && r.gain).toBe(-39.9);
  });
  it("signale une marge non positive après récompense", () => {
    const r = simulate({ ...DEFAULT_INPUT, M: 0.1, C: 0.8, S: 8 });
    expect(r.ok && r.marginNotPositive).toBe(true);
    expect(r.ok && r.breakEvenExtraPurchases).toBeNull();
  });
  it("seuil jamais négatif quand l'ancien dispositif coûtait plus cher", () => {
    const r = simulate({ ...DEFAULT_INPUT, B: 100 });
    expect(r.ok && r.breakEvenExtraPurchases).toBe(0);
  });
  it("refuse les entrées invalides", () => {
    const r = simulate({ ...DEFAULT_INPUT, S: 0, X: 1.5, N: -1, P: -2 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(["N", "P", "S", "X"]);
  });
});

describe("prix", () => {
  it("sont centralisés en centimes et l'économie annuelle vaut 39,80 €", () => {
    expect(PRICES.monthlyCents).toBe(1990);
    expect(PRICES.yearlyCents).toBe(19900);
    expect(yearlySavingCents).toBe(3980);
  });
});
