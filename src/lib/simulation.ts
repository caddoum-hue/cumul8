// Simulateur de la landing : trois scénarios comparables (0 %, 3 %, 5 % de passages en plus).
// Règles de calcul (euros, par mois) :
//  - seuls les habitués qui prennent la carte comptent (taux d'adoption) ;
//  - le coût des cadeaux porte sur TOUS leurs passages tamponnés, y compris ceux qui auraient eu lieu sans carte ;
//  - le résultat se lit en MARGE, jamais en chiffre d'affaires : le CA supplémentaire est affiché pour information
//    mais n'est jamais comparé à l'abonnement.
// Les intermédiaires ne sont pas arrondis ; l'affichage arrondit.

export type Hypotheses = {
  clientsJour: number; // passages en caisse par jour d'ouverture
  habitues: number; // part des passages faits par des habitués, en %
  jours: number; // jours d'ouverture par mois
  adoption: number; // part des habitués qui prennent la carte, en %
  P: number; // ticket moyen
  M: number; // marge par passage, après marchandise
  S: number; // tampons pour le cadeau
  C: number; // coût de revient du cadeau
  util: number; // part des cadeaux gagnés réellement utilisés, en %
  A: number; // abonnement Cumul8 par mois
  B: number; // coût mensuel évité (cartes papier qu'on n'imprime plus)
};

export const SCENARIOS = [0, 3, 5] as const;

/** Hypothèses par défaut de Cumul8, affichées comme telles (pas des moyennes sectorielles). */
export const ADOPTION_DEFAUT = 30;
/** Part des cadeaux utilisés. Dans l'étude de Nunes et Drèze (Journal of Consumer Research, 2006, carte de lavage auto),
 * 19 à 34 % des clients vont jusqu'au cadeau. Compter 50 % surestime donc plutôt le coût des cadeaux. */
export const UTILISATION_DEFAUT = 50;

export type Scenario = {
  hausse: number; // % de passages en plus chez les porteurs de carte
  passagesCarte: number; // passages mensuels des porteurs de carte, sans hausse
  passagesEnPlus: number;
  ca: number; // chiffre d'affaires supplémentaire (information)
  marge: number; // marge supplémentaire
  cadeauxNb: number; // cadeaux utilisés par mois
  cadeaux: number; // coût des cadeaux
  abonnement: number;
  economie: number; // coût évité
  resultat: number; // marge supplémentaire − cadeaux − abonnement + coût évité
};

export function passagesCarte(h: Pick<Hypotheses, "clientsJour" | "habitues" | "jours" | "adoption">): number {
  return h.clientsJour * (h.habitues / 100) * h.jours * (h.adoption / 100);
}

/** Coût des cadeaux rapporté à un passage tamponné. */
export function coutParPassage(h: Pick<Hypotheses, "C" | "S" | "util">): number {
  return h.S > 0 ? (h.C / h.S) * (h.util / 100) : 0;
}

export function scenario(h: Hypotheses, hausse: number): Scenario {
  const base = passagesCarte(h);
  const plus = (base * hausse) / 100;
  const c = coutParPassage(h);
  const marge = plus * h.M;
  const cadeaux = (base + plus) * c;
  return {
    hausse,
    passagesCarte: base,
    passagesEnPlus: plus,
    ca: plus * h.P,
    marge,
    cadeauxNb: h.S > 0 ? ((base + plus) / h.S) * (h.util / 100) : 0,
    cadeaux,
    abonnement: h.A,
    economie: h.B,
    resultat: marge - cadeaux - h.A + h.B,
  };
}

/**
 * Hausse de passages (en %) à partir de laquelle le résultat devient positif.
 * null quand aucune hausse ne suffit : chaque passage en plus coûte autant ou plus en cadeau qu'il ne laisse de marge,
 * ou personne ne prend la carte.
 */
export function pointMort(h: Hypotheses): number | null {
  const base = passagesCarte(h);
  const c = coutParPassage(h);
  const parPassage = h.M - c;
  const fixe = h.A - h.B + base * c;
  if (fixe <= 0) return 0;
  if (base <= 0 || parPassage <= 0) return null;
  return (fixe / (base * parPassage)) * 100;
}
