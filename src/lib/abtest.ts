// Comparaison de deux variantes sur un taux (ex. demandes envoyées / visites).
// Test z de deux proportions, sans approximation exotique : suffisant pour décider, et affiché avec prudence.

export type Comparaison = {
  tauxA: number; tauxB: number; // en %
  ecart: number; // points de pourcentage, B − A
  z: number | null;
  verdict: "trop_tot" | "b_meilleure" | "a_meilleure" | "pas_de_difference";
};

/** Visites minimales par variante avant de conclure (en dessous, le hasard domine). */
export const VISITES_MIN = 100;

export function comparer(nA: number, visitesA: number, nB: number, visitesB: number): Comparaison {
  const tauxA = visitesA > 0 ? (nA / visitesA) * 100 : 0;
  const tauxB = visitesB > 0 ? (nB / visitesB) * 100 : 0;
  const ecart = tauxB - tauxA;
  if (visitesA < VISITES_MIN || visitesB < VISITES_MIN) return { tauxA, tauxB, ecart, z: null, verdict: "trop_tot" };
  const pA = nA / visitesA, pB = nB / visitesB, p = (nA + nB) / (visitesA + visitesB);
  const se = Math.sqrt(p * (1 - p) * (1 / visitesA + 1 / visitesB));
  const z = se > 0 ? (pB - pA) / se : 0;
  const verdict = z > 1.96 ? "b_meilleure" : z < -1.96 ? "a_meilleure" : "pas_de_difference";
  return { tauxA, tauxB, ecart, z, verdict };
}
