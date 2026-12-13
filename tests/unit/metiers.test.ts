import { describe, expect, it } from "vitest";
import { simulate } from "@/lib/calculator";
import { HAUSSE_PRUDENTE, METIERS, UTILISATION_CADEAUX, habituesPourPayer, passages, rythme } from "@/lib/metiers";

describe("profils métier du simulateur", () => {
  it("ont des identifiants uniques et un choix « Autre commerce »", () => {
    expect(new Set(METIERS.map((m) => m.id)).size).toBe(METIERS.length);
    expect(METIERS.some((m) => m.id === "autre")).toBe(true);
  });

  it.each(METIERS.map((m) => [m.nom, m] as const))("%s : gain positif avec l’hypothèse prudente", (_, m) => {
    const { N, X } = passages({ clientsJour: m.clientsJour, habitues: m.habitues, jours: m.jours, hausse: HAUSSE_PRUDENTE });
    const r = simulate({ N, X, P: m.P, M: m.M, S: m.S, C: (m.C * UTILISATION_CADEAUX) / 100, A: 19.9 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.gain).toBeGreaterThan(0);
    expect(r.marginNotPositive).toBe(false);
    // Un cadeau atteignable en un an au plus par un habitué.
    expect(m.S).toBeLessThanOrEqual(m.visitesAn);
  });

  it("calcule les passages des habitués et le rythme lisible", () => {
    expect(passages({ clientsJour: 120, habitues: 50, jours: 26, hausse: 5 })).toEqual({ N: 1560, X: 78 });
    expect(rythme(35, 26)).toEqual({ n: 2, par: "jour" });
    expect(rythme(12, 22)).toEqual({ n: 3, par: "semaine" });
    expect(rythme(3, 22)).toEqual({ n: 3, par: "mois" });
  });

  it("compte les habitués à garder pour payer l'année", () => {
    expect(habituesPourPayer({ visitesAn: 150, M: 4 }, 19.9)).toBe(1); // 600 € de marge > 238,80 €
    expect(habituesPourPayer({ visitesAn: 6, M: 28 }, 19.9)).toBe(2); // 168 € de marge par an
  });
});
