// Villes et métiers de la recherche de nouveaux commerces. Ajouter une ville = une ligne ici, puis active: true.
export type City = { key: string; label: string; departement: string; communes: string[]; active: boolean };
/** communes : codes INSEE (arrondissements compris pour Paris, Lyon et Marseille, tels que Sirene les enregistre). */
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
export const CITIES: City[] = [
  { key: "toulouse", label: "Toulouse", departement: "31", communes: ["31555"], active: true },
  { key: "bordeaux", label: "Bordeaux", departement: "33", communes: ["33063"], active: false },
  { key: "montpellier", label: "Montpellier", departement: "34", communes: ["34172"], active: false },
  { key: "lyon", label: "Lyon", departement: "69", communes: ["69123", ...range(69381, 69389)], active: false },
  { key: "marseille", label: "Marseille", departement: "13", communes: ["13055", ...range(13201, 13216)], active: false },
  { key: "lille", label: "Lille", departement: "59", communes: ["59350"], active: false },
  { key: "paris", label: "Paris", departement: "75", communes: ["75056", ...range(75101, 75120)], active: false },
  { key: "nantes", label: "Nantes", departement: "44", communes: ["44109"], active: false },
  { key: "nice", label: "Nice", departement: "06", communes: ["06088"], active: false },
];
export type Trade = { key: string; label: string; naf: Record<string, string>; words: string[]; active: boolean };
/** naf : code d'activité → activité Cumul8 par défaut (affinée ensuite par le nom) ; words : mots cherchés dans les annonces BODACC. */
export const TRADES: Trade[] = [
  { key: "restauration", label: "Restauration", active: true,
    naf: { "56.10A": "restaurant", "56.10C": "fast_food", "56.30Z": "bar" },
    words: ["restaur", "café", "salon de thé", "coffee", "pizz", "snack", "sandwich", "boissons", "burger", "sushi", "kebab"] },
  { key: "boulangerie", label: "Boulangeries et pâtisseries", active: false, naf: { "10.71C": "boulangerie", "10.71D": "patisserie_cookies" }, words: ["boulanger", "pâtisser"] },
  { key: "coiffure", label: "Barbers et coiffeurs", active: false, naf: { "96.02A": "coiffeur" }, words: ["coiffure", "barbier"] },
  { key: "beaute", label: "Instituts et ongleries", active: false, naf: { "96.02B": "institut" }, words: ["beauté", "ongle", "esthétique"] },
  { key: "lavage", label: "Lavages auto", active: false, naf: { "45.20A": "lavage" }, words: ["lavage"] },
  { key: "padel", label: "Clubs de padel", active: false, naf: { "93.11Z": "padel", "93.12Z": "padel" }, words: ["padel"] },
];
export const cityOf = (key: string) => CITIES.find((c) => c.key === key && c.active);
export const tradeOf = (key: string) => TRADES.find((t) => t.key === key && t.active);
