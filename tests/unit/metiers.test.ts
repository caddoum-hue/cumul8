import { describe, expect, it } from "vitest";
import { METIERS } from "@/lib/metiers";
import { ADOPTION_DEFAUT, SCENARIOS, UTILISATION_DEFAUT, pointMort, scenario, type Hypotheses } from "@/lib/simulation";

const hyp = (m: (typeof METIERS)[number], extra: Partial<Hypotheses> = {}): Hypotheses => ({
  clientsJour: m.clientsJour, habitues: m.habitues, jours: m.jours, adoption: ADOPTION_DEFAUT, P: m.P, M: m.M, S: m.S, C: m.C,
  util: UTILISATION_DEFAUT, A: 19.9, B: 0, ...extra,
});

describe("profils métier du simulateur", () => {
  it("ont des identifiants uniques et un choix « Autre commerce »", () => {
    expect(new Set(METIERS.map((m) => m.id)).size).toBe(METIERS.length);
    expect(METIERS.some((m) => m.id === "autre")).toBe(true);
  });

  it.each(METIERS.map((m) => [m.nom, m] as const))("%s : scénario 0 % en perte, cadeau atteignable, marge par passage positive", (_, m) => {
    expect(scenario(hyp(m), 0).resultat).toBeLessThan(0); // sans passage en plus, la carte coûte : on l'affiche
    expect(m.M).toBeGreaterThan(m.C / m.S);
    expect(m.S).toBeLessThanOrEqual(m.visitesAn);
    expect(m.M).toBeLessThan(m.P); // la marge n'est jamais confondue avec le ticket
  });
});

describe("simulation à trois scénarios", () => {
  const coffee = hyp(METIERS.find((m) => m.id === "coffee")!);

  it("propose 0, 3 et 5 %", () => expect([...SCENARIOS]).toEqual([0, 3, 5]));

  it("calcule chaque poste (coffee shop par défaut)", () => {
    // 120 × 50 % × 26 j × 30 % = 468 passages de porteurs de carte ; cadeau 1,50 € / 10 tampons × 50 % = 0,075 € par passage.
    const s0 = scenario(coffee, 0);
    expect(s0.passagesCarte).toBeCloseTo(468);
    expect(s0.ca).toBe(0);
    expect(s0.cadeaux).toBeCloseTo(35.1);
    expect(s0.resultat).toBeCloseTo(-55);
    const s3 = scenario(coffee, 3);
    expect(s3.passagesEnPlus).toBeCloseTo(14.04);
    expect(s3.ca).toBeCloseTo(84.24);
    expect(s3.marge).toBeCloseTo(56.16);
    expect(s3.cadeaux).toBeCloseTo(36.153);
    expect(s3.resultat).toBeCloseTo(0.107);
    const s5 = scenario(coffee, 5);
    expect(s5.ca).toBeCloseTo(140.4);
    expect(s5.marge).toBeCloseTo(93.6);
    expect(s5.resultat).toBeCloseTo(36.845);
  });

  it("le résultat se lit en marge, jamais en chiffre d'affaires", () => {
    const s = scenario(coffee, 5);
    expect(s.resultat).toBeCloseTo(s.marge - s.cadeaux - s.abonnement + s.economie);
    expect(s.resultat).toBeLessThan(s.ca - s.abonnement);
  });

  it("donne le point d'équilibre en % de passages en plus", () => {
    expect(pointMort(coffee)!).toBeCloseTo(2.994, 2);
    expect(scenario(coffee, pointMort(coffee)!).resultat).toBeCloseTo(0);
    expect(pointMort({ ...coffee, adoption: 0 })).toBeNull();
    expect(pointMort({ ...coffee, M: 0.05 })).toBeNull();
    expect(pointMort({ ...coffee, A: 0, B: 100 })).toBe(0);
  });

  it("le taux d'adoption change le nombre de passages concernés", () => {
    expect(scenario({ ...coffee, adoption: 60 }, 0).passagesCarte).toBeCloseTo(936);
    expect(scenario({ ...coffee, adoption: 0 }, 5).resultat).toBeCloseTo(-19.9);
  });
});
