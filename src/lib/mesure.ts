// Mesure d'audience sans cookie ni identifiant.
// Le navigateur n'envoie qu'un couple (étape, canal) ; la base n'enregistre qu'un compteur par jour.
// Aucune adresse IP, aucun identifiant de visiteur, aucune URL complète n'est conservée.

/** Canaux d'acquisition suivis. L'ordre est celui des tableaux de bord. */
export const CANAUX = [
  "instagram", "instagram_dm", "tiktok", "email", "terrain", "commercial", "partenaire",
  "seo", "bouche_a_oreille", "autre_site", "direct", "autre",
] as const;
export type Canal = (typeof CANAUX)[number];

export const NOM_CANAL: Record<Canal, string> = {
  instagram: "Instagram (organique)",
  instagram_dm: "Message Instagram",
  tiktok: "TikTok (organique)",
  email: "Email de prospection",
  terrain: "Prospection terrain",
  commercial: "Commercial indépendant",
  partenaire: "Partenaire apporteur",
  seo: "Moteur de recherche",
  bouche_a_oreille: "Bouche-à-oreille",
  autre_site: "Autre site (lien)",
  direct: "Accès direct",
  autre: "Autre",
};

/** Choix proposés au gérant à l'inscription (« Comment avez-vous connu Cumul8 ? »). */
export const CANAUX_INSCRIPTION: Canal[] = [
  "instagram", "tiktok", "instagram_dm", "email", "terrain", "commercial", "partenaire", "seo", "bouche_a_oreille", "autre",
];
export const NOM_CANAL_INSCRIPTION: Partial<Record<Canal, string>> = {
  instagram: "Instagram", tiktok: "TikTok", instagram_dm: "Un message reçu sur Instagram", email: "Un email reçu",
  terrain: "Un passage en boutique, un flyer ou une affiche", commercial: "Un commercial Cumul8",
  partenaire: "Un partenaire qui m’a recommandé Cumul8", seo: "Une recherche Google ou autre", bouche_a_oreille: "Le bouche-à-oreille",
  autre: "Autre",
};

/** Étapes mesurées anonymement sur le site (compteurs quotidiens). */
export const ETAPES_SITE = ["visite", "demo", "simulateur", "inscription_debut", "demande_demo"] as const;
export type EtapeSite = (typeof ETAPES_SITE)[number];

export const NOM_ETAPE_SITE: Record<EtapeSite, string> = {
  visite: "Visites",
  demo: "Démo utilisée",
  simulateur: "Simulateur utilisé",
  inscription_debut: "Début d’inscription",
  demande_demo: "Demande de démo",
};

/** Test A/B de la première section de la page d'accueil (variante a = actuelle, b = « Vos clients sont déjà venus »).
 * Mettre ACTIF à false pour n'afficher que la variante a. */
export const TEST_ACCROCHE = { id: "accroche-1", actif: true } as const;
export const VARIANTES = ["a", "b"] as const;
export type Variante = (typeof VARIANTES)[number];
export const ETAPES_VARIANTE = [
  "visite", "cta_apercu", "cta_essai", "demo", "simulateur", "inscription_debut", "demande_apercu", "demande_demo",
] as const;
export type EtapeVariante = (typeof ETAPES_VARIANTE)[number];
export const NOM_ETAPE_VARIANTE: Record<EtapeVariante, string> = {
  visite: "Visites", cta_apercu: "Clic « aperçu gratuit »", cta_essai: "Clic « essai 30 jours »", demo: "Démo utilisée",
  simulateur: "Simulateur utilisé", inscription_debut: "Début d’inscription", demande_apercu: "Demande d’aperçu envoyée",
  demande_demo: "Demande envoyée (aperçu ou démo)",
};
export const estVariante = (v: unknown): v is Variante => v === "a" || v === "b";
export const estEtapeVariante = (v: unknown): v is EtapeVariante => typeof v === "string" && (ETAPES_VARIANTE as readonly string[]).includes(v);

/** Étapes calculées en base à partir des comptes gérants (cohorte inscrite sur la période). */
export const ETAPES_COMPTE = [
  ["comptes", "Comptes créés"],
  ["email_confirme", "Email confirmé"],
  ["programme_active", "Programme activé"],
  ["premiere_carte", "1re carte client"],
  ["premier_tampon", "1er tampon"],
  ["dix_cartes", "10 cartes clients"],
  ["premier_cadeau", "1er cadeau débloqué"],
  ["payant", "Abonnement payant"],
] as const;

export const estCanal = (v: unknown): v is Canal => typeof v === "string" && (CANAUX as readonly string[]).includes(v);
export const estEtapeSite = (v: unknown): v is EtapeSite => typeof v === "string" && (ETAPES_SITE as readonly string[]).includes(v);

/** Code commercial ou partenaire : lettres, chiffres, tirets, 2 à 24 caractères, en majuscules. */
export function nettoyerCode(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const c = v.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{1,23}$/.test(c) ? c : null;
}

/** Campagne : courte, sans caractère spécial. */
export function nettoyerCampagne(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const c = v.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9._-]{0,39}$/.test(c) ? c : null;
}

const MOTEURS = /(^|\.)(google|bing|duckduckgo|qwant|ecosia|yahoo|yandex|startpage|brave|lilo|baidu)\./;

/**
 * Déduit le canal d'arrivée à partir des paramètres UTM, sinon du site d'origine.
 * Seule la catégorie est gardée : le site d'origine lui-même n'est jamais transmis.
 */
export function canalDepuis(params: URLSearchParams, referrer: string, hoteSite: string): { canal: Canal; code: string | null; campagne: string | null } {
  const src = (params.get("utm_source") ?? "").trim().toLowerCase();
  const med = (params.get("utm_medium") ?? "").trim().toLowerCase();
  const campagne = nettoyerCampagne(params.get("utm_campaign"));
  const code = nettoyerCode(params.get("ref") ?? params.get("utm_content"));
  if (src) {
    let canal: Canal;
    if (src === "instagram" || src === "ig") canal = med === "dm" ? "instagram_dm" : "instagram";
    else if (src === "tiktok") canal = "tiktok";
    else if (src === "email" || med === "email" || med === "cold-email") canal = "email";
    else if (src === "terrain" || src === "qr" || src === "flyer") canal = "terrain";
    else if (src === "commercial") canal = "commercial";
    else if (src === "partenaire") canal = "partenaire";
    else if (src === "google" || src === "bing") canal = med === "organic" ? "seo" : "autre";
    else canal = "autre";
    return { canal, code: canal === "commercial" || canal === "partenaire" ? code : null, campagne };
  }
  let hote = "";
  try { hote = referrer ? new URL(referrer).hostname.toLowerCase() : ""; } catch { hote = ""; }
  const site = hoteSite.toLowerCase().replace(/^www\./, "");
  if (!hote || hote === site || hote.endsWith(`.${site}`)) return { canal: "direct", code: null, campagne: null };
  if (MOTEURS.test(`.${hote}`)) return { canal: "seo", code: null, campagne: null };
  if (/(^|\.)instagram\.com$/.test(hote)) return { canal: "instagram", code: null, campagne: null };
  if (/(^|\.)tiktok\.com$/.test(hote)) return { canal: "tiktok", code: null, campagne: null };
  return { canal: "autre_site", code: null, campagne: null };
}
