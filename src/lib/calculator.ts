// Calculateur commun (landing et Sales). Toutes les valeurs en euros HT sur une même période mensuelle.
// Les intermédiaires ne sont pas arrondis ; seuls les montants finaux sont arrondis au centime.

export type CalcInput = {
  N: number; // achats habituels qui seraient tamponnés même sans Cumul8 (entier ≥ 0)
  X: number; // achats payants réellement supplémentaires supposés (entier ≥ 0)
  P: number; // panier moyen
  M: number; // marge contributive par achat, après coûts variables, avant fidélité
  S: number; // seuil de tampons (entier > 0)
  C: number; // coût économique du cadeau (inclut le manque à gagner s'il remplace une vente)
  A: number; // abonnement mensuel équivalent
  B?: number; // coût mensuel réellement évité de l'ancien dispositif (0 par défaut)
};

export type CalcResult =
  | {
      ok: true;
      extraRevenue: number;
      rewardsCost: number;
      gain: number;
      breakEvenExtraPurchases: number | null; // null si chaque visite supplémentaire ne dégage pas de marge positive
      marginNotPositive: boolean;
    }
  | { ok: false; errors: Partial<Record<keyof CalcInput, string>> };

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export function validate(i: CalcInput): Partial<Record<keyof CalcInput, string>> {
  const e: Partial<Record<keyof CalcInput, string>> = {};
  const finite = (k: keyof CalcInput) => Number.isFinite(i[k] ?? 0);
  if (!Number.isInteger(i.N) || i.N < 0) e.N = "Nombre entier positif ou nul.";
  if (!Number.isInteger(i.X) || i.X < 0) e.X = "Nombre entier positif ou nul.";
  if (!Number.isInteger(i.S) || i.S <= 0) e.S = "Nombre entier supérieur à 0.";
  for (const k of ["P", "M", "C", "A", "B"] as const) {
    if (!finite(k) || (i[k] ?? 0) < 0) e[k] = "Montant positif ou nul.";
  }
  return e;
}

export function simulate(input: CalcInput): CalcResult {
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const { N, X, P, M, S, C, A } = input;
  const B = input.B ?? 0;
  const rewardPerPurchase = C / S;
  const extraRevenue = X * P;
  const rewardsCost = (N + X) * rewardPerPurchase;
  const gain = X * M - rewardsCost - A + B;
  const marginPerExtra = M - rewardPerPurchase;
  const marginNotPositive = !(marginPerExtra > 0);
  const breakEven = marginNotPositive
    ? null
    : Math.max(0, Math.ceil(round12((A + N * rewardPerPurchase - B) / marginPerExtra)));
  return {
    ok: true,
    extraRevenue: round2(extraRevenue),
    rewardsCost: round2(rewardsCost),
    gain: round2(gain),
    breakEvenExtraPurchases: breakEven,
    marginNotPositive,
  };
}

// Neutralise le bruit binaire avant un plafond (ex. 10.000000000002 → 10).
function round12(v: number) {
  return Math.round(v * 1e9) / 1e9;
}

export const DEFAULT_INPUT: CalcInput = { N: 200, X: 15, P: 8, M: 4, S: 8, C: 0.8, A: 19.9, B: 0 };
