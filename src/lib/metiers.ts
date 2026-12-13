// Profils de commerce du simulateur (landing et Sales).
// Le simulateur parle de fidélisation : faire revenir les habitués plus souvent, ne pas les laisser
// partir chez le voisin qui a une carte, et transformer un client de passage en habitué.
// Valeurs volontairement prudentes, en euros HT : des points de départ que le commerçant ajuste.
// Source citée quand elle existe : Observatoire FIDUCIAL de la coiffure 2025 (ticket 42 €, 6,4 visites par client et par an).

export type Metier = {
  id: string;
  nom: string; // libellé du bouton
  emoji: string;
  unite: string; // ce que le client achète, au singulier : « café », « coupe »
  unites: string; // pluriel
  cadeau: string; // récompense typique : « un café offert »
  galere: string; // le problème du métier, dans ses mots
  clientsJour: number; // passages en caisse par jour d'ouverture
  habitues: number; // part des passages faits par des habitués, en %
  jours: number; // jours d'ouverture par mois
  P: number; // ticket moyen
  M: number; // marge par passage, après marchandise
  S: number; // tampons pour le cadeau, calé sur le rythme de visite du métier
  C: number; // coût de revient du cadeau
  visitesAn: number; // passages d'un habitué par an
};

export const METIERS: Metier[] = [
  { id: "coffee", nom: "Coffee shop", emoji: "☕", unite: "café", unites: "cafés", cadeau: "un café offert",
    galere: "Vos habitués passent tous les matins, jusqu’au jour où la chaîne d’en face leur offre une appli de fidélité. Donnez-leur une raison de rester.",
    clientsJour: 120, habitues: 50, jours: 26, P: 6, M: 4, S: 10, C: 1.5, visitesAn: 150 },
  { id: "boulangerie", nom: "Boulangerie", emoji: "🥖", unite: "passage", unites: "passages", cadeau: "une viennoiserie offerte",
    galere: "Vous voyez vos habitués tous les jours. Le jour où une autre boulangerie ouvre dans la rue, qu’est-ce qui les retient chez vous ?",
    clientsJour: 350, habitues: 60, jours: 26, P: 6, M: 2.5, S: 10, C: 0.6, visitesAn: 200 },
  { id: "snack", nom: "Snack / kebab", emoji: "🥙", unite: "menu", unites: "menus", cadeau: "un menu offert",
    galere: "Trois snacks dans la rue, les mêmes prix. Celui qui a une carte de fidélité garde les habitués des deux autres.",
    clientsJour: 120, habitues: 40, jours: 26, P: 11, M: 4.5, S: 10, C: 3, visitesAn: 50 },
  { id: "pizzeria", nom: "Pizzeria", emoji: "🍕", unite: "pizza", unites: "pizzas", cadeau: "une pizza offerte",
    galere: "Le client qui commande chez vous un vendredi sur deux peut le faire tous les vendredis s’il voit sa pizza offerte approcher.",
    clientsJour: 70, habitues: 40, jours: 26, P: 14, M: 6, S: 10, C: 4, visitesAn: 25 },
  { id: "restaurant", nom: "Restaurant", emoji: "🍽️", unite: "couvert", unites: "couverts", cadeau: "un dessert offert",
    galere: "Le midi, vos clients tournent entre plusieurs adresses du quartier. La carte fait pencher la balance vers vous.",
    clientsJour: 80, habitues: 35, jours: 24, P: 22, M: 9, S: 10, C: 2, visitesAn: 20 },
  { id: "foodtruck", nom: "Food truck", emoji: "🚚", unite: "repas", unites: "repas", cadeau: "un repas offert",
    galere: "Vous changez d’emplacement selon les jours. La carte donne à vos habitués une raison de vous suivre.",
    clientsJour: 70, habitues: 40, jours: 20, P: 11, M: 5, S: 10, C: 3, visitesAn: 30 },
  { id: "bubbletea", nom: "Bubble tea / glacier", emoji: "🧋", unite: "boisson", unites: "boissons", cadeau: "une boisson offerte",
    galere: "Une clientèle qui adore tester la nouvelle adresse. Une carte qui avance à chaque boisson transforme l’envie en habitude.",
    clientsJour: 100, habitues: 40, jours: 26, P: 6, M: 4, S: 10, C: 1.5, visitesAn: 40 },
  { id: "coiffeur", nom: "Coiffeur", emoji: "💇", unite: "coupe", unites: "coupes", cadeau: "un soin offert",
    galere: "Une cliente qui passe de 6 à 9 semaines entre deux coupes, c’est un tiers de chiffre en moins. Et un jour, elle teste le salon d’à côté.",
    clientsJour: 15, habitues: 70, jours: 22, P: 42, M: 28, S: 5, C: 6, visitesAn: 6 },
  { id: "barbier", nom: "Barbier", emoji: "💈", unite: "coupe", unites: "coupes", cadeau: "une taille de barbe offerte",
    galere: "Un client qui espace ses coupes de 3 à 5 semaines, c’est 5 passages perdus par an. Et des barbers, il y en a à chaque coin de rue.",
    clientsJour: 20, habitues: 70, jours: 24, P: 22, M: 18, S: 6, C: 6, visitesAn: 12 },
  { id: "onglerie", nom: "Onglerie", emoji: "💅", unite: "prestation", unites: "prestations", cadeau: "un nail art offert",
    galere: "Le remplissage, c’est toutes les 3 semaines. Une cliente qui laisse traîner finit souvent chez l’onglerie qui fait une promo.",
    clientsJour: 10, habitues: 75, jours: 22, P: 40, M: 28, S: 6, C: 8, visitesAn: 12 },
  { id: "institut", nom: "Institut de beauté", emoji: "🌸", unite: "soin", unites: "soins", cadeau: "un soin découverte offert",
    galere: "Une cliente satisfaite qui oublie de reprendre rendez-vous, c’est la perte la plus discrète d’un institut.",
    clientsJour: 10, habitues: 65, jours: 22, P: 50, M: 32, S: 5, C: 10, visitesAn: 8 },
  { id: "fleuriste", nom: "Fleuriste", emoji: "💐", unite: "bouquet", unites: "bouquets", cadeau: "un petit bouquet offert",
    galere: "Vos clients reviennent pour les grandes occasions. La carte leur donne une raison de passer entre deux, plutôt qu’au supermarché.",
    clientsJour: 40, habitues: 35, jours: 24, P: 28, M: 14, S: 6, C: 6, visitesAn: 10 },
  { id: "caviste", nom: "Caviste", emoji: "🍷", unite: "achat", unites: "achats", cadeau: "une bouteille offerte",
    galere: "Vos clients viennent pour vos conseils… et achètent parfois au supermarché. La carte récompense ceux qui reviennent chez vous.",
    clientsJour: 40, habitues: 45, jours: 24, P: 25, M: 8, S: 8, C: 5, visitesAn: 15 },
  { id: "epicerie", nom: "Épicerie / primeur", emoji: "🧺", unite: "panier", unites: "paniers", cadeau: "un produit offert",
    galere: "Vos habitués font une partie de leurs courses chez vous, le reste ailleurs. La carte les pousse à en faire un peu plus ici.",
    clientsJour: 120, habitues: 55, jours: 26, P: 18, M: 5, S: 10, C: 2, visitesAn: 80 },
  { id: "pressing", nom: "Pressing", emoji: "👔", unite: "dépôt", unites: "dépôts", cadeau: "une pièce nettoyée offerte",
    galere: "Un client de pressing peut rester des années, tant que le pressing qui ouvre à côté ne l’attire pas avec une promo.",
    clientsJour: 40, habitues: 70, jours: 24, P: 18, M: 11, S: 10, C: 4, visitesAn: 15 },
  { id: "autre", nom: "Autre commerce", emoji: "🏪", unite: "passage", unites: "passages", cadeau: "un cadeau",
    galere: "Vos habitués sont votre fonds de commerce. Les faire revenir un peu plus souvent, c’est le chiffre le plus facile à gagner.",
    clientsJour: 50, habitues: 50, jours: 24, P: 15, M: 7, S: 10, C: 3, visitesAn: 20 },
];

export const METIER_PAR_DEFAUT = METIERS[0];

/** Part des cadeaux réellement utilisés. Étude de référence (carte de lavage auto, Nunes et Drèze 2006) :
 * 19 à 34 % des clients vont jusqu'au cadeau en 9 mois. 50 % reste donc une hypothèse prudente. */
export const UTILISATION_CADEAUX = 50;

/** Hausse des passages des habitués selon le scénario choisi. */
export const SCENARIOS = [
  { id: "prudent", nom: "Un peu plus souvent", hausse: 5 },
  { id: "moyen", nom: "Plus souvent", hausse: 10 },
  { id: "bon", nom: "Beaucoup plus souvent", hausse: 15 },
] as const;
export type ScenarioId = (typeof SCENARIOS)[number]["id"];

export type Hypotheses = { clientsJour: number; habitues: number; jours: number; hausse: number };

/** Passages mensuels des habitués (N) et passages en plus (X) pour le calculateur. */
export function passages(h: Hypotheses): { N: number; X: number } {
  const N = Math.round(h.clientsJour * (h.habitues / 100) * h.jours);
  return { N, X: Math.round((N * h.hausse) / 100) };
}

/** Rythme lisible d'un nombre de passages par mois : « 2 par jour », « 3 par semaine ». */
export function rythme(parMois: number, jours: number): { n: number; par: "jour" | "semaine" | "mois" } {
  const parJour = parMois / jours;
  if (parJour >= 1) return { n: Math.ceil(parJour), par: "jour" };
  const parSemaine = parMois / (52 / 12);
  if (parSemaine >= 1) return { n: Math.ceil(parSemaine), par: "semaine" };
  return { n: Math.max(1, Math.ceil(parMois)), par: "mois" };
}

/** Habitués à garder pour payer un an d'abonnement, d'après la marge qu'ils laissent en un an. */
export function habituesPourPayer(m: Pick<Metier, "visitesAn" | "M">, abonnementMensuel: number): number {
  return Math.max(1, Math.ceil((abonnementMensuel * 12) / (m.visitesAn * m.M)));
}
