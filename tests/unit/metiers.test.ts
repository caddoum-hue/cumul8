import { describe, expect, it } from "vitest";
import { simulate } from "@/lib/calculator";
import { METIERS } from "@/lib/metiers";

describe("profils métier du simulateur", () => {
  it("ont des identifiants uniques", () => {
    expect(new Set(METIERS.map((m) => m.id)).size).toBe(METIERS.length);
  });
  it.each(METIERS.map((m) => [m.nom, m] as const))("%s : valeurs valides, gain positif et rentable", (_, m) => {
    const r = simulate({ N: m.N, X: m.X, P: m.P, M: m.M, S: m.S, C: m.C, A: 19.9, B: 0 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.gain).toBeGreaterThan(0);
    expect(r.marginNotPositive).toBe(false);
    // Hypothèse prudente : au plus 1 vente en plus pour 5 ventes d'habitués.
    expect(m.X).toBeLessThanOrEqual(m.N / 5);
  });
});
