// Prospection : statuts, activités, score expliqué et regroupement terrain. Aucune API payante, tout est calculé ici.
import type { Prospect } from "@/lib/crm";
import { CITIES } from "./villes";

export const STATUSES = [
  ["nouveau", "Nouveau"], ["a_rechercher", "Coordonnées à rechercher"], ["a_contacter", "À contacter"],
  ["dm_envoye", "DM envoyé"], ["email_envoye", "Email envoyé"], ["a_repondu", "A répondu"], ["interesse", "Intéressé"],
  ["a_relancer", "À relancer"], ["essai_gratuit", "Essai gratuit"], ["carte_creee", "Carte créée"],
  ["client_payant", "Client payant"], ["non_interesse", "Non intéressé"], ["ne_plus_contacter", "Ne plus contacter"],
] as const;
export type Status = (typeof STATUSES)[number][0];
export const STATUS_KEYS = STATUSES.map(([k]) => k) as [Status, ...Status[]];
export const statusLabel = (s: string) => STATUSES.find(([k]) => k === s)?.[1] ?? s;
/** Pas encore sollicité. */
export const TO_CONTACT: string[] = ["nouveau", "a_rechercher", "a_contacter"];
/** A répondu, ou est allé plus loin. */
export const REPLIED: string[] = ["a_repondu", "interesse", "essai_gratuit", "carte_creee", "client_payant"];
export const CLOSED: string[] = ["client_payant", "non_interesse", "ne_plus_contacter"];

export const CONFIDENCE = {
  confirme: { icon: "🟢", label: "Confirmé" }, probable: { icon: "🟠", label: "Probable, à vérifier" }, introuvable: { icon: "🔴", label: "Introuvable" },
} as const;

type Activity = { label: string; sector: string; family: "cafe" | "rapide" | "restaurant" | "beaute" | "autre"; frequency: number; fit: number };
/** frequency : fréquence d'achat sur 30 ; fit : pertinence pour une carte à tampons sur 20 (estimations par métier). */
export const ACTIVITIES: Record<string, Activity> = {
  coffee_shop: { label: "Coffee shop", sector: "coffee_shop", family: "cafe", frequency: 30, fit: 20 },
  matcha: { label: "Bar à matcha", sector: "coffee_shop", family: "cafe", frequency: 28, fit: 20 },
  bubble_tea: { label: "Bubble tea", sector: "bubble_tea_glacier", family: "cafe", frequency: 26, fit: 20 },
  salon_the: { label: "Salon de thé", sector: "coffee_shop", family: "cafe", frequency: 23, fit: 18 },
  boulangerie: { label: "Boulangerie", sector: "boulangerie", family: "rapide", frequency: 30, fit: 17 },
  patisserie_cookies: { label: "Cookies / pâtisserie", sector: "boulangerie", family: "rapide", frequency: 21, fit: 18 },
  sandwicherie: { label: "Sandwicherie", sector: "fast_food", family: "rapide", frequency: 27, fit: 19 },
  fast_food: { label: "Restauration rapide", sector: "fast_food", family: "rapide", frequency: 25, fit: 19 },
  kebab: { label: "Kebab", sector: "fast_food", family: "rapide", frequency: 25, fit: 20 },
  tacos: { label: "Tacos", sector: "fast_food", family: "rapide", frequency: 25, fit: 20 },
  smash_burger: { label: "Smash burger", sector: "fast_food", family: "rapide", frequency: 23, fit: 20 },
  pizzeria: { label: "Pizzeria", sector: "pizzeria", family: "rapide", frequency: 22, fit: 19 },
  sushi: { label: "Sushi", sector: "fast_food", family: "rapide", frequency: 19, fit: 18 },
  brunch: { label: "Brunch", sector: "coffee_shop", family: "cafe", frequency: 16, fit: 16 },
  restaurant: { label: "Restaurant", sector: "autre", family: "restaurant", frequency: 13, fit: 12 },
  bar: { label: "Bar", sector: "autre", family: "restaurant", frequency: 15, fit: 9 },
  barbershop: { label: "Barbershop", sector: "barbershop", family: "beaute", frequency: 16, fit: 19 },
  coiffeur: { label: "Coiffeur", sector: "barbershop", family: "beaute", frequency: 11, fit: 16 },
  onglerie: { label: "Onglerie", sector: "onglerie_institut", family: "beaute", frequency: 15, fit: 18 },
  institut: { label: "Institut de beauté", sector: "onglerie_institut", family: "beaute", frequency: 13, fit: 17 },
  lavage: { label: "Station de lavage", sector: "lavage_auto", family: "autre", frequency: 14, fit: 15 },
  padel: { label: "Club de padel", sector: "autre", family: "autre", frequency: 18, fit: 12 },
  autre: { label: "Autre commerce", sector: "autre", family: "autre", frequency: 10, fit: 8 },
};
export const activityOf = (key: string | null | undefined): Activity => ACTIVITIES[key ?? ""] ?? ACTIVITIES.autre;
const SECTOR_ACTIVITY: Record<string, string> = {
  fast_food: "fast_food", pizzeria: "pizzeria", barbershop: "barbershop", coffee_shop: "coffee_shop", boulangerie: "boulangerie",
  onglerie_institut: "onglerie", lavage_auto: "lavage", bubble_tea_glacier: "bubble_tea",
};
export const activityFromSector = (sector: string | null) => SECTOR_ACTIVITY[sector ?? ""] ?? "autre";

export type LeadFields = {
  status: string; siren: string | null; siret: string | null; legal_name: string | null; trade_sign: string | null; naf: string | null;
  activity: string | null; event_type: "ouverture" | "reprise" | null; event_on: string | null; event_source: string | null; registry_url: string | null;
  opening_verified: boolean; opening_on: string | null; opening_proof: string | null; opening_note: string | null;
  facebook: string | null; tiktok: string | null; instagram_confidence: keyof typeof CONFIDENCE | null; instagram_evidence: string | null;
  instagram_checked_on: string | null; independent: boolean | null; rne_opposition: boolean | null; rne_unlocked_at: string | null;
  excluded_reason: string | null; error_note: string | null; messages: Record<string, string>;
  last_contact_at: string | null; last_contact_kind: string | null; contact_count: number;
};
export type Lead = Pick<Prospect, "id" | "business_name" | "sector" | "city" | "district" | "address" | "postal_code" | "latitude" | "longitude"
  | "website" | "instagram" | "phone" | "email" | "data_source" | "source_url" | "verified_on" | "stage" | "opposed_at" | "notes" | "created_at" | "is_test">
  & LeadFields & { next_due: string | null };

export const LEAD_COLUMNS =
  "status, siren, siret, legal_name, trade_sign, naf, activity, event_type, event_on, event_source, registry_url, opening_verified, opening_on, opening_proof, opening_note, facebook, tiktok, instagram_confidence, instagram_evidence, instagram_checked_on, independent, rne_opposition, rne_unlocked_at, excluded_reason, error_note, messages, last_contact_at, last_contact_kind, contact_count";

export const leadActivity = (l: Pick<Lead, "activity" | "sector">) => l.activity ?? activityFromSector(l.sector);
/** Refus de prospection signalé au registre : affiché partout, ne bloque pas les messages (décision du 23/12/2026). */
export const rneRefused = (l: Pick<Lead, "rne_opposition">) => Boolean(l.rne_opposition);
export const hasDigital = (l: Pick<Lead, "instagram" | "email" | "facebook">) => Boolean(l.instagram || l.email || l.facebook);
/** Messageable tout de suite : un canal, pas d'opposition, pas encore sollicité, pas écarté. */
export const readyNow = (l: Lead) => hasDigital(l) && !l.opposed_at && !l.excluded_reason && TO_CONTACT.includes(l.status);
export const needsVisit = (l: Lead) => !l.opposed_at && !l.excluded_reason && !CLOSED.includes(l.status) && !hasDigital(l);

/** Villes ouvertes à la prospection : proximité maximale. */
const HOME = CITIES.filter((c) => c.active);
export type ScoreLine = { label: string; points: number; max: number; why: string };

const days = (from: string, now: Date) => Math.floor((now.getTime() - new Date(from).getTime()) / 86_400_000);

/** Score sur 100, chaque ligne expliquée. Une information absente ne vaut jamais preuve (« pas de fidélité trouvée » n'est pas compté). */
export function scoreLead(l: Pick<Lead, "activity" | "sector" | "opening_verified" | "opening_on" | "event_on" | "event_type" | "instagram" | "instagram_confidence" | "independent" | "city" | "postal_code">, now = new Date()) {
  const a = activityOf(leadActivity(l));
  const lines: ScoreLine[] = [];
  const add = (label: string, points: number, max: number, why: string) => lines.push({ label, points, max, why });
  add("Fréquence d'achat", a.frequency, 30, `Estimation pour un commerce de type « ${a.label} ».`);

  const opened = l.opening_on ?? l.event_on;
  if (l.opening_verified && opened) {
    const age = days(opened, now);
    if (age <= 90) add("Ouverture récente vérifiée", 20, 20, "Ouverture au public prouvée, il y a moins de 3 mois.");
    else if (age <= 180) add("Ouverture récente vérifiée", 10, 20, "Ouverture au public prouvée, il y a 3 à 6 mois.");
    else add("Ouverture récente vérifiée", 0, 20, "Ouverture prouvée, mais il y a plus de 6 mois.");
  } else if (l.event_type === "ouverture") add("Ouverture récente vérifiée", 5, 20, "Création signalée au registre, ouverture au public non prouvée.");
  else if (l.event_type === "reprise") add("Ouverture récente vérifiée", 3, 20, "Changement d'exploitant au registre, pas une ouverture prouvée.");
  else add("Ouverture récente vérifiée", 0, 20, "Aucune ouverture récente connue.");

  add("Pertinence de l'activité", a.fit, 20, "Adaptation du métier à une carte à tampons.");
  if (l.instagram && l.instagram_confidence === "confirme") add("Instagram professionnel", 15, 15, "Compte confirmé. Activité récente à contrôler en ouvrant le profil.");
  else if (l.instagram) add("Instagram professionnel", 7, 15, "Compte trouvé mais à vérifier.");
  else add("Instagram professionnel", 0, 15, "Aucun compte rattaché avec certitude.");
  if (l.independent === true) add("Commerce indépendant", 10, 10, "Pas de réseau ni de franchise repéré.");
  else if (l.independent === false) add("Commerce indépendant", 0, 10, "Réseau, franchise ou groupe.");
  else add("Commerce indépendant", 5, 10, "Indépendance non vérifiée.");
  const home = HOME.some((c) => c.label.toLowerCase() === (l.city ?? "").toLowerCase());
  const near = HOME.some((c) => (l.postal_code ?? "").startsWith(c.departement));
  add("Proximité", home ? 5 : near ? 3 : 0, 5, home ? "Dans une ville ouverte à la prospection." : near ? "Dans le même département." : "Hors des villes ouvertes.");
  const total = lines.reduce((s, x) => s + x.points, 0);
  return { total, lines, level: total >= 70 ? ("haute" as const) : total >= 50 ? ("moyenne" as const) : ("basse" as const) };
}
export const LEVEL_CLASS = { haute: "pot-A", moyenne: "pot-B", basse: "pot-C" } as const;

/** « 54B rue d'Alsace-Lorraine » → « Rue d'Alsace-Lorraine ». */
export function streetOf(address: string | null): string {
  const s = (address ?? "").trim().replace(/^\d+\s*(?:bis|ter|quater|[a-z])?\s*(?:[-/]\s*\d+\s*)?[, ]+/i, "").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : "Rue inconnue";
}

export type Geo = { latitude: number | null; longitude: number | null };
export function distanceM(a: Geo, b: Geo): number {
  if (a.latitude == null || a.longitude == null || b.latitude == null || b.longitude == null) return Infinity;
  const rad = Math.PI / 180;
  const x = (Number(b.longitude) - Number(a.longitude)) * rad * Math.cos(((Number(a.latitude) + Number(b.latitude)) / 2) * rad);
  const y = (Number(b.latitude) - Number(a.latitude)) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

/** Groupes de commerces à pied (rayon en mètres autour du premier commerce du groupe, plus gros groupes d'abord). */
export function clusters<T extends Geo>(items: T[], radius = 500): T[][] {
  const left = items.filter((i) => i.latitude != null && i.longitude != null);
  const out: T[][] = [];
  while (left.length) {
    let best: T[] = [];
    for (const c of left) {
      const g = left.filter((o) => distanceM(c, o) <= radius);
      if (g.length > best.length) best = g;
    }
    out.push(best);
    for (const b of best) left.splice(left.indexOf(b), 1);
  }
  return out;
}

/** Ordre de visite : du plus proche au plus proche, commerces sans position à la fin. */
export function routeOrder<T extends Geo>(items: T[]): T[] {
  const rest = items.filter((i) => i.latitude != null);
  const out: T[] = [];
  let cur = rest.shift();
  while (cur) {
    out.push(cur);
    const from: T = cur;
    rest.sort((a, b) => distanceM(from, a) - distanceM(from, b));
    cur = rest.shift();
  }
  return [...out, ...items.filter((i) => i.latitude == null)];
}

type Place = Pick<Lead, "business_name" | "address" | "postal_code" | "city">;
const place = (p: Place, named: boolean) => [named ? p.business_name.replace(/\s*\(.*\)$/, "") : "", p.address, p.postal_code, p.city].filter(Boolean).join(" ");
export const mapsSearch = (p: Place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place(p, true))}`;
/** Google Maps accepte 9 étapes intermédiaires au maximum : une longue tournée est découpée, chaque partie repart du dernier arrêt. */
export function tourLinks(stops: Place[]): string[] {
  const links: string[] = [];
  for (let i = 0; i < stops.length; i += 10) {
    const part = stops.slice(i, i + 10).map((s) => place(s, false));
    const q = new URLSearchParams({ api: "1", travelmode: "walking", destination: part[part.length - 1] });
    if (i > 0) q.set("origin", place(stops[i - 1], false));
    if (part.length > 1) q.set("waypoints", part.slice(0, -1).join("|"));
    links.push(`https://www.google.com/maps/dir/?${q}`);
  }
  return links;
}
