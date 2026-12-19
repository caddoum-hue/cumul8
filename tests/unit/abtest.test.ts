import { describe, expect, it } from "vitest";
import { comparer } from "@/lib/abtest";
import { estEtapeVariante, estVariante } from "@/lib/mesure";

describe("comparaison A/B", () => {
  it("refuse de conclure avant 100 visites par variante", () => {
    expect(comparer(5, 50, 20, 60).verdict).toBe("trop_tot");
  });
  it("détecte un écart net", () => {
    const c = comparer(10, 500, 40, 500); // 2 % contre 8 %
    expect(c.tauxA).toBeCloseTo(2);
    expect(c.tauxB).toBeCloseTo(8);
    expect(c.ecart).toBeCloseTo(6);
    expect(c.verdict).toBe("b_meilleure");
    expect(comparer(40, 500, 10, 500).verdict).toBe("a_meilleure");
  });
  it("ne voit pas de différence dans le bruit", () => {
    expect(comparer(20, 500, 23, 500).verdict).toBe("pas_de_difference");
  });
  it("valide variantes et étapes", () => {
    expect(estVariante("b")).toBe(true);
    expect(estVariante("c")).toBe(false);
    expect(estEtapeVariante("cta_apercu")).toBe(true);
    expect(estEtapeVariante("x")).toBe(false);
  });
});
