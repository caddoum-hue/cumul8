import { resolveDesign, type Design } from "@/lib/carte/design";

// Modèles prêts à l'emploi du générateur de démonstrations (Cumul8 Sales), un par métier prospecté.
// Le commercial part d'un modèle puis ajuste nom, couleurs, tampons, cadeau et conditions.

export type DemoModele = {
  id: string;
  nom: string;
  emoji: string;
  icon: string; // pictogramme des tampons (voir STAMP_ICONS)
  bg: string; text: string; stamp: string;
  achat: string; // achat qui donne un tampon
  seuil: number;
  cadeau: string;
  conditions: string;
};

export const DEMO_MODELES: DemoModele[] = [
  { id: "snack", nom: "Fast-food / snack", emoji: "🥙", icon: "snack", bg: "#111111", text: "#FFFFFF", stamp: "#FF6542",
    achat: "menu acheté", seuil: 10, cadeau: "un menu offert", conditions: "Un tampon par menu, sur place ou à emporter. Hors livraison." },
  { id: "pizzeria", nom: "Pizzeria", emoji: "🍕", icon: "pizza", bg: "#7A1F1A", text: "#FFF4E6", stamp: "#F2B84B",
    achat: "pizza achetée", seuil: 10, cadeau: "une pizza offerte", conditions: "Un tampon par pizza achetée. Pizza offerte au choix dans la carte classique." },
  { id: "barbier", nom: "Barbershop", emoji: "💈", icon: "barber", bg: "#111111", text: "#F4E7C5", stamp: "#D4AF37",
    achat: "coupe réalisée", seuil: 8, cadeau: "une coupe offerte", conditions: "Un tampon par coupe. Cadeau valable sur une coupe simple." },
  { id: "coffee", nom: "Coffee shop", emoji: "☕", icon: "cafe", bg: "#3B2418", text: "#F6E9DA", stamp: "#E8B07A",
    achat: "boisson achetée", seuil: 10, cadeau: "un café offert", conditions: "Un tampon par boisson chaude ou froide." },
  { id: "boulangerie", nom: "Boulangerie", emoji: "🥖", icon: "boulangerie", bg: "#F6EFE3", text: "#2B1D14", stamp: "#C0573C",
    achat: "passage en caisse", seuil: 10, cadeau: "une viennoiserie offerte", conditions: "Un tampon par passage à partir de 3 € d'achat." },
  { id: "onglerie", nom: "Onglerie / institut", emoji: "💅", icon: "coeur", bg: "#F4C6D0", text: "#3A1420", stamp: "#B8325A",
    achat: "prestation réalisée", seuil: 6, cadeau: "une pose de vernis offerte", conditions: "Un tampon par prestation. Cadeau non cumulable avec une autre offre." },
  { id: "lavage", nom: "Lavage auto", emoji: "🚗", icon: "autre", bg: "#034BDB", text: "#FFFFFF", stamp: "#FFFFFF",
    achat: "lavage effectué", seuil: 8, cadeau: "un lavage extérieur offert", conditions: "Un tampon par lavage. Cadeau valable sur la formule extérieur." },
  { id: "bubbletea", nom: "Bubble tea / glacier", emoji: "🧋", icon: "the", bg: "#1F4D3A", text: "#EEF6EE", stamp: "#B9E4C9",
    achat: "boisson ou glace achetée", seuil: 8, cadeau: "une boisson offerte", conditions: "Un tampon par boisson ou glace, taille M minimum." },
  { id: "coiffeur", nom: "Coiffeur", emoji: "💇", icon: "fleur", bg: "#6B1E2E", text: "#FFF1F0", stamp: "#F7C5BE",
    achat: "coupe réalisée", seuil: 6, cadeau: "un soin offert", conditions: "Un tampon par coupe ou couleur." },
  { id: "restaurant", nom: "Restaurant", emoji: "🍽️", icon: "restaurant", bg: "#0B1840", text: "#FFFFFF", stamp: "#FF6542",
    achat: "repas", seuil: 8, cadeau: "un dessert offert", conditions: "Un tampon par repas, midi ou soir." },
  { id: "autre", nom: "Autre commerce", emoji: "🏪", icon: "autre", bg: "#034BDB", text: "#FFFFFF", stamp: "#FF6542",
    achat: "achat", seuil: 10, cadeau: "un cadeau", conditions: "" },
];

export const DEMO_MODELE_IDS = DEMO_MODELES.map((m) => m.id) as [string, ...string[]];

export const modele = (id: string) => DEMO_MODELES.find((m) => m.id === id) ?? DEMO_MODELES[DEMO_MODELES.length - 1];

/** Démonstration telle que lue en base (fonction demo_public ou table sales_demos). */
export type DemoData = {
  token: string;
  business_name: string;
  template: string;
  city: string | null;
  brand_color: string;
  text_color: string | null;
  stamp_color: string | null;
  stamp_icon: string;
  show_name: boolean;
  eligible_purchase: string;
  threshold: number;
  reward_label: string;
  conditions: string | null;
  logo_base64: string | null;
  logo_width?: number | null;
  logo_height?: number | null;
  expires_at?: string;
};

export const logoDataUrl = (d: Pick<DemoData, "logo_base64">) => (d.logo_base64 ? `data:image/png;base64,${d.logo_base64}` : null);

/** Apparence de la carte de démo, avec le même moteur que les vraies cartes. */
export function demoDesign(d: DemoData): Design {
  return {
    ...resolveDesign({ id: "demo", sector: d.stamp_icon, brand_color: d.brand_color, text_color: d.text_color, stamp_color: d.stamp_color,
      stamp_icon: d.stamp_icon, show_name: d.show_name }),
    logoUrl: logoDataUrl(d),
  };
}

/** Mention obligatoire sur tout support de démonstration. */
export const MENTION_FICTIVE = "Démonstration fictive : aucun programme réel n’est actif, aucun tampon ni cadeau n’a de valeur.";
