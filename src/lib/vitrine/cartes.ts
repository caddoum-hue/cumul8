import type { Design } from "@/lib/carte/design";

// Cartes d'exemple du site vitrine : commerces FICTIFS, logos dessinés ici (aucun logo réel).
// Rendues par le vrai composant <Pass> avec le même objet Design que « Personnaliser ma carte ».

export type CarteExemple = {
  id: string;
  metier: string;
  nom: string;
  sigle: string;
  bg: string; text: string; stamp: string;
  icon: string;
  seuil: number;
  tampons: number;
  cadeau: string;
  regle: string;
};

export const CARTES_EXEMPLE: CarteExemple[] = [
  { id: "coffee", metier: "Coffee shop", nom: "Grain d’Or", sigle: "G", bg: "#3B2418", text: "#F6E9DA", stamp: "#E8B07A", icon: "cafe",
    seuil: 10, tampons: 7, cadeau: "Le 11e café offert", regle: "Un tampon par boisson" },
  { id: "barber", metier: "Barber", nom: "Maison Lame", sigle: "ML", bg: "#141414", text: "#F4E7C5", stamp: "#D4AF37", icon: "barber",
    seuil: 8, tampons: 5, cadeau: "La 9e coupe offerte", regle: "Un tampon par coupe" },
  { id: "institut", metier: "Institut de beauté", nom: "Atelier Velours", sigle: "AV", bg: "#4A2440", text: "#FBE9F1", stamp: "#F3B6CF", icon: "fleur",
    seuil: 6, tampons: 4, cadeau: "Un soin visage offert", regle: "Un tampon par soin" },
  { id: "onglerie", metier: "Onglerie", nom: "Ongle & Co", sigle: "O&", bg: "#F6C9D4", text: "#3A1420", stamp: "#B8325A", icon: "vernis",
    seuil: 8, tampons: 3, cadeau: "La 9e pose à moitié prix", regle: "Un tampon par pose" },
  { id: "burger", metier: "Smash burger", nom: "Smash Club", sigle: "SC", bg: "#1B1B1B", text: "#FFFFFF", stamp: "#FFC233", icon: "snack",
    seuil: 10, tampons: 8, cadeau: "Un menu offert", regle: "Un tampon par menu" },
  { id: "boulangerie", metier: "Boulangerie", nom: "Le Fournil", sigle: "F", bg: "#F4ECDD", text: "#2B1D14", stamp: "#C0573C", icon: "boulangerie",
    seuil: 10, tampons: 6, cadeau: "Une viennoiserie offerte", regle: "Un tampon dès 3 € d’achat" },
  { id: "pizzeria", metier: "Pizzeria", nom: "Forno Rosso", sigle: "FR", bg: "#7A1F1A", text: "#FFF4E6", stamp: "#F2B84B", icon: "pizza",
    seuil: 10, tampons: 4, cadeau: "La 11e pizza offerte", regle: "Un tampon par pizza" },
  { id: "lavage", metier: "Lavage auto", nom: "Bulle Express", sigle: "B", bg: "#0D4E9C", text: "#FFFFFF", stamp: "#8FE3FF", icon: "goutte",
    seuil: 8, tampons: 5, cadeau: "Un lavage extérieur offert", regle: "Un tampon par lavage" },
  { id: "brunch", metier: "Brunch", nom: "Dimanche Matin", sigle: "DM", bg: "#F3D46E", text: "#33260A", stamp: "#D9502B", icon: "oeuf",
    seuil: 8, tampons: 2, cadeau: "Un jus pressé offert", regle: "Un tampon par brunch" },
  { id: "matcha", metier: "Matcha bar", nom: "Midori", sigle: "M", bg: "#1F4D3A", text: "#EEF6EE", stamp: "#B9E4C9", icon: "the",
    seuil: 8, tampons: 6, cadeau: "Un matcha latte offert", regle: "Un tampon par boisson" },
];

// Cartes d'exemple réservées aux pages métier : elles n'apparaissent pas dans le carrousel de l'accueil.
const CARTES_PAGES_METIER: CarteExemple[] = [
  { id: "restaurant", metier: "Restaurant", nom: "Chez Colette", sigle: "C", bg: "#23402F", text: "#F5EFE0", stamp: "#E9B872", icon: "restaurant",
    seuil: 8, tampons: 6, cadeau: "Un dessert offert", regle: "Un tampon par repas" },
  { id: "coiffeur", metier: "Coiffeur", nom: "Studio Mèche", sigle: "SM", bg: "#6B1E2E", text: "#FFF1F0", stamp: "#F7C5BE", icon: "barber",
    seuil: 5, tampons: 3, cadeau: "Un soin offert", regle: "Un tampon par visite" },
];

/** Logo fictif : pastille ronde avec le sigle, dessinée en SVG (data URI). */
export function logoFictif(c: CarteExemple): string {
  const fs = c.sigle.length > 1 ? 15 : 20;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="68" height="68" viewBox="0 0 34 34"><circle cx="17" cy="17" r="16" fill="${c.stamp}"/><circle cx="17" cy="17" r="13.2" fill="none" stroke="${c.bg}" stroke-opacity=".35" stroke-width=".8"/><text x="17" y="17" dy=".36em" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${fs}" fill="${c.bg}" letter-spacing="-.5">${c.sigle.replace("&", "&amp;")}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function designExemple(c: CarteExemple): Design {
  const sombre = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 150;
  };
  return {
    bg: c.bg, text: c.text, stampFill: c.stamp, stampInk: sombre(c.stamp) ? "#FFFFFF" : c.bg,
    icon: c.icon, showName: true, logoUrl: logoFictif(c), bannerUrl: null,
  };
}

export const carteExemple = (id: string) => [...CARTES_EXEMPLE, ...CARTES_PAGES_METIER].find((c) => c.id === id) ?? CARTES_EXEMPLE[0];
