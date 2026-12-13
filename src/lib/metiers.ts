// Profils de commerce pour le simulateur de la landing et de Sales.
// Valeurs mensuelles en euros HT, volontairement prudentes : ce sont des points de départ
// que le commerçant ajuste, pas des promesses.

export type Metier = {
  id: string;
  nom: string; // libellé du bouton
  emoji: string;
  unite: string; // ce que le client achète, au singulier : « café », « coupe »
  unites: string; // pluriel
  feminin: boolean; // accord de « vendu(e)s »
  cadeau: string; // récompense typique : « un café offert »
  galere: string; // le problème du métier, dans ses mots
  N: number; // ventes par mois aux habitués (tamponnées même sans Cumul8)
  X: number; // ventes en plus supposées grâce à la carte
  P: number; // ticket moyen
  M: number; // marge par vente
  S: number; // tampons pour le cadeau
  C: number; // coût du cadeau pour le commerce
};

export const METIERS: Metier[] = [
  { id: "coffee", nom: "Coffee shop", emoji: "☕", unite: "café", unites: "cafés", feminin: false, cadeau: "un café offert",
    galere: "La chaîne d’à côté a son appli de fidélité. Vos habitués, eux, ont une carte papier qu’ils oublient une fois sur deux.",
    N: 600, X: 60, P: 4.5, M: 3, S: 10, C: 1.5 },
  { id: "boulangerie", nom: "Boulangerie", emoji: "🥖", unite: "passage en caisse", unites: "passages en caisse", feminin: false, cadeau: "une viennoiserie offerte",
    galere: "Le matin ça défile, mais rien ne retient le client quand le terminal de cuisson ouvre au coin de la rue.",
    N: 1500, X: 150, P: 6, M: 2.5, S: 10, C: 0.5 },
  { id: "snack", nom: "Snack / kebab", emoji: "🥙", unite: "menu", unites: "menus", feminin: false, cadeau: "un menu offert",
    galere: "Trois snacks dans la même rue, les mêmes prix : le client va là où il a une raison d’aller.",
    N: 500, X: 50, P: 10, M: 4.5, S: 10, C: 2.5 },
  { id: "pizzeria", nom: "Pizzeria", emoji: "🍕", unite: "pizza", unites: "pizzas", feminin: true, cadeau: "une pizza offerte",
    galere: "Les plateformes de livraison prennent 30 % et gardent vos clients. La fidélité, c’est en direct.",
    N: 400, X: 40, P: 13, M: 6, S: 10, C: 3.5 },
  { id: "restaurant", nom: "Restaurant", emoji: "🍽️", unite: "couvert", unites: "couverts", feminin: false, cadeau: "un dessert offert",
    galere: "Le midi, les clients du quartier tournent entre cinq adresses. Il faut qu’ils pensent à vous en premier.",
    N: 300, X: 25, P: 22, M: 9, S: 10, C: 2 },
  { id: "foodtruck", nom: "Food truck", emoji: "🚚", unite: "repas", unites: "repas", feminin: false, cadeau: "un repas offert",
    galere: "Vous changez d’emplacement : sans fidélité, vos clients ne vous suivent pas.",
    N: 300, X: 30, P: 11, M: 5, S: 10, C: 3 },
  { id: "bubbletea", nom: "Bubble tea / glacier", emoji: "🧋", unite: "boisson", unites: "boissons", feminin: true, cadeau: "une boisson offerte",
    galere: "Une clientèle jeune, volatile, qui suit la nouveauté. Une carte dans le téléphone, elle la garde.",
    N: 400, X: 40, P: 6, M: 4, S: 10, C: 1.5 },
  { id: "coiffeur", nom: "Coiffeur", emoji: "💇", unite: "coupe", unites: "coupes", feminin: true, cadeau: "un soin offert",
    galere: "Une cliente qui espace ses coupes de 6 à 9 semaines, c’est un tiers de chiffre en moins. Et elle finit par tester ailleurs.",
    N: 150, X: 10, P: 35, M: 22, S: 8, C: 6 },
  { id: "barbier", nom: "Barbier", emoji: "💈", unite: "coupe", unites: "coupes", feminin: true, cadeau: "une taille de barbe offerte",
    galere: "Un nouveau barber ouvre tous les six mois. Vos clients réguliers sont votre fonds de commerce.",
    N: 200, X: 15, P: 22, M: 15, S: 10, C: 6 },
  { id: "onglerie", nom: "Onglerie", emoji: "💅", unite: "pose", unites: "poses", feminin: true, cadeau: "un nail art offert",
    galere: "Les remplissages tombent à date fixe… quand la cliente revient. Sinon elle part chez la promo du moment.",
    N: 120, X: 8, P: 40, M: 24, S: 8, C: 8 },
  { id: "institut", nom: "Institut de beauté", emoji: "🌸", unite: "soin", unites: "soins", feminin: false, cadeau: "un soin découverte offert",
    galere: "Une cliente satisfaite qui ne reprend pas rendez-vous, c’est la plus grosse perte invisible d’un institut.",
    N: 100, X: 8, P: 50, M: 30, S: 8, C: 10 },
  { id: "fleuriste", nom: "Fleuriste", emoji: "💐", unite: "bouquet", unites: "bouquets", feminin: false, cadeau: "un petit bouquet offert",
    galere: "Entre la Saint-Valentin et la fête des mères, il faut donner aux clients une raison de passer.",
    N: 150, X: 12, P: 30, M: 15, S: 8, C: 6 },
  { id: "caviste", nom: "Caviste", emoji: "🍷", unite: "achat", unites: "achats", feminin: false, cadeau: "une bouteille offerte",
    galere: "Le supermarché fait des foires aux vins deux fois par an. Vous, vous avez le conseil… et il faut qu’on s’en souvienne.",
    N: 200, X: 20, P: 25, M: 8, S: 10, C: 5 },
  { id: "epicerie", nom: "Épicerie / primeur", emoji: "🧺", unite: "panier", unites: "paniers", feminin: false, cadeau: "un bon de 5 € offert",
    galere: "Le drive du supermarché est pratique. Votre carte doit rendre votre boutique encore plus pratique.",
    N: 400, X: 30, P: 20, M: 5, S: 10, C: 2 },
  { id: "pressing", nom: "Pressing", emoji: "👔", unite: "dépôt", unites: "dépôts", feminin: false, cadeau: "une pièce nettoyée offerte",
    galere: "Un client de pressing reste des années, tant qu’un concurrent ne lui propose pas -20 % à l’ouverture.",
    N: 200, X: 15, P: 18, M: 10, S: 10, C: 4 },
];

export const METIER_PAR_DEFAUT = METIERS[0];
