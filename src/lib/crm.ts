// CRM de prospection (Cumul8 Sales) : étapes, canaux, secteurs, lecture et contrôle des fichiers CSV.
import { z } from "zod";

export const STAGES = [
  ["a_qualifier", "À qualifier"],
  ["a_contacter", "À contacter"],
  ["contacte", "Contacté"],
  ["reponse_recue", "Réponse reçue"],
  ["interesse", "Intéressé"],
  ["demo_demandee", "Maquette demandée"],
  ["demo_envoyee", "Maquette envoyée"],
  ["demo_realisee", "Démonstration réalisée"],
  ["essai_active", "Essai commencé"],
  ["premier_client", "Premier véritable tampon"],
  ["actif", "Commerce actif à J+7"],
  ["abonnement_payant", "Client payant"],
  ["perdu", "Perdu"],
  ["ne_plus_contacter", "Ne plus contacter"],
] as const;
export type Stage = (typeof STAGES)[number][0];
export const STAGE_KEYS = STAGES.map(([k]) => k) as [Stage, ...Stage[]];
export const stageLabel = (s: string) => STAGES.find(([k]) => k === s)?.[1] ?? s;
/** Étapes actives de l'entonnoir (hors perdu / ne plus contacter). */
export const OPEN_STAGES = STAGE_KEYS.filter((s) => s !== "perdu" && s !== "ne_plus_contacter");

/** Étapes mesurées sur le compte commerçant lié (avancent toutes seules, jamais en arrière). */
export const MEASURED_STAGES = ["essai_active", "premier_client", "actif", "abonnement_payant"];
/** Anciennes clés acceptées à l'import. */
export const STAGE_ALIASES: Record<string, string> = { rendez_vous: "demo_realisee", maquette_demandee: "demo_demandee", maquette_envoyee: "demo_envoyee" };

export const LOST_REASONS = [
  ["prix", "Prix jugé trop élevé"],
  ["deja_equipe", "Déjà équipé (autre logiciel)"],
  ["carte_papier", "Garde sa carte papier"],
  ["pas_le_temps", "Pas le temps"],
  ["caisse", "Peur de ralentir la caisse"],
  ["clients_nutiliseront_pas", "Pense que ses clients ne l'utiliseront pas"],
  ["associe", "Doit en parler à un associé"],
  ["pas_interesse", "Pas intéressé"],
  ["ferme_injoignable", "Fermé ou injoignable"],
  ["autre", "Autre"],
] as const;
export const LOST_KEYS = LOST_REASONS.map(([k]) => k) as [string, ...string[]];
export const lostLabel = (k: string) => LOST_REASONS.find(([x]) => x === k)?.[1] ?? k;

export const CHANNELS = [
  ["terrain", "Prospection terrain"],
  ["instagram_organique", "Instagram organique"],
  ["tiktok_organique", "TikTok organique"],
  ["dm_instagram", "DM Instagram"],
  ["cold_email", "Email de prospection"],
  ["commercial_independant", "Commercial indépendant"],
  ["partenaire", "Partenaire apporteur d'affaires"],
  ["seo", "Référencement naturel"],
  ["site", "Demande via le site"],
  ["recommandation", "Recommandation"],
  ["autre", "Autre"],
] as const;
export type Channel = (typeof CHANNELS)[number][0];
export const CHANNEL_KEYS = CHANNELS.map(([k]) => k) as [Channel, ...Channel[]];
export const channelLabel = (c: string) => CHANNELS.find(([k]) => k === c)?.[1] ?? c;

export const SECTORS = [
  ["fast_food", "Fast-food / snack"],
  ["pizzeria", "Pizzeria"],
  ["barbershop", "Barbershop"],
  ["coffee_shop", "Coffee shop"],
  ["boulangerie", "Boulangerie"],
  ["onglerie_institut", "Onglerie / institut"],
  ["lavage_auto", "Lavage auto"],
  ["bubble_tea_glacier", "Bubble tea / glacier"],
  ["autre", "Autre"],
] as const;
export const sectorLabel = (s: string | null) => SECTORS.find(([k]) => k === s)?.[1] ?? s ?? "";

export const INTERACTIONS = [
  ["visite", "Visite"], ["appel", "Appel"], ["email", "Email"], ["dm", "DM Instagram"],
  ["rendez_vous", "Rendez-vous"], ["reponse", "Réponse du commerce"], ["autre", "Autre"],
] as const;
export const TASK_KINDS = [
  ["relance", "Relance"], ["appel", "Appel"], ["email", "Email"], ["dm", "DM"], ["visite", "Visite"],
  ["rendez_vous", "Rendez-vous"], ["autre", "Autre"],
] as const;

export type Prospect = {
  id: string; business_name: string; sector: string | null; city: string | null; district: string | null;
  address: string | null; postal_code: string | null; latitude: number | null; longitude: number | null;
  website: string | null; instagram: string | null; phone: string | null; email: string | null;
  contact_name: string | null; contact: string | null;
  data_source: string | null; source_url: string | null; verified_on: string | null;
  potential: "A" | "B" | "C" | null; potential_reason: string | null; route: string | null;
  source: string; stage: string; do_not_contact: boolean; opposed_at: string | null;
  objections: string | null; notes: string | null; next_action: string | null; next_action_on: string | null;
  demo_url: string | null; last_interaction_at: string | null; furthest_rank: number;
  assigned_to: string | null; attribution_locked_at: string | null; created_at: string; updated_at: string;
  message_variant: string | null; lost_reason: string | null; is_test: boolean; establishment_id: string | null;
};

// ---------------------------------------------------------------------------
// Normalisation des champs saisis ou importés
// ---------------------------------------------------------------------------
export function normalizeUrl(v: string): string {
  const s = v.trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

/** « @compte », « instagram.com/compte/ » ou « compte » → « compte ». */
export function normalizeInstagram(v: string): string {
  const s = v.trim();
  if (!s) return "";
  const m = s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  return (m ? m[1] : s.replace(/^@/, "")).replace(/\/$/, "");
}

/** Date française JJ/MM/AAAA acceptée en plus de AAAA-MM-JJ. */
export function normalizeDate(v: string): string {
  const s = v.trim();
  const fr = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return fr ? `${fr[3]}-${fr[2]}-${fr[1]}` : s;
}

const opt = (max: number) => z.string().trim().max(max);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date AAAA-MM-JJ").refine((d) => !Number.isNaN(Date.parse(d)), "date invalide");
const httpUrl = z.string().max(500).regex(/^https?:\/\/[^\s]+\.[^\s]+$/i, "lien invalide");

/** Champs de la fiche prospect (formulaire et import), clés = colonnes de la base. */
export const prospectSchema = z.object({
  business_name: z.string().trim().min(2, "nom du commerce obligatoire").max(120),
  sector: opt(40), city: opt(80), district: opt(80), address: opt(200),
  postal_code: z.union([z.literal(""), z.string().regex(/^\d{5}$/, "code postal à 5 chiffres")]),
  latitude: z.union([z.literal(""), z.string().regex(/^-?\d{1,2}(\.\d+)?$/, "latitude invalide")]),
  longitude: z.union([z.literal(""), z.string().regex(/^-?\d{1,3}(\.\d+)?$/, "longitude invalide")]),
  website: z.union([z.literal(""), httpUrl.max(300)]),
  instagram: z.union([z.literal(""), z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "compte Instagram invalide")]),
  phone: z.union([z.literal(""), z.string().max(30).regex(/^[0-9+ .()-]{9,}$/, "téléphone invalide")]),
  email: z.union([z.literal(""), z.string().max(160).email("email invalide")]),
  contact_name: opt(80),
  data_source: opt(120),
  source_url: z.union([z.literal(""), httpUrl]),
  verified_on: z.union([z.literal(""), isoDate]),
  potential: z.enum(["", "A", "B", "C"], { message: "potentiel A, B ou C" }),
  potential_reason: opt(300), route: opt(60),
  source: z.enum(CHANNEL_KEYS, { message: "canal inconnu" }),
  stage: z.enum(STAGE_KEYS, { message: "statut inconnu" }),
  do_not_contact: z.boolean(),
  objections: opt(1000), notes: opt(2000), next_action: opt(200),
  next_action_on: z.union([z.literal(""), isoDate]),
  demo_url: z.union([z.literal(""), z.string().max(500).regex(/^https:\/\/[^\s]+$/i, "le lien de démo doit commencer par https://")]),
  message_variant: opt(60),
  lost_reason: z.union([z.literal(""), z.enum(LOST_KEYS, { message: "motif de refus inconnu" })]),
  is_test: z.boolean(),
});
export type ProspectInput = z.infer<typeof prospectSchema>;

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------
/** Lecture RFC 4180 (guillemets, retours à la ligne dans les cellules), séparateur « , » ou « ; » détecté sur l'en-tête. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim() !== "")) rows.push(row);
  return rows;
}

/** Colonnes du fichier d'import (voir docs/CRM-IMPORT.md) → champs de la fiche. */
export const IMPORT_COLUMNS: Record<string, keyof ProspectInput | "last_interaction_on" | null> = {
  nom_commerce: "business_name", secteur: "sector", ville: "city", quartier: "district", adresse: "address",
  code_postal: "postal_code", latitude: "latitude", longitude: "longitude", site_internet: "website",
  instagram: "instagram", telephone_pro: "phone", email_pro: "email",
  source_nom: "data_source", source_url: "source_url", date_verification: "verified_on", potentiel: "potential",
  justification_potentiel: "potential_reason", tournee: "route", canal_acquisition: "source", statut: "stage",
  commercial: null, derniere_interaction: "last_interaction_on", prochaine_action: "next_action",
  objections: "objections", notes: "notes", lien_demo: "demo_url", opposition_prospection: "do_not_contact",
  variante_message: "message_variant", motif_refus: "lost_reason", test: "is_test",
  contact: "contact_name", // facultatif : fonction ou prénom de l'interlocuteur (jamais de coordonnées personnelles)
};
export const EXPORT_HEADER = Object.keys(IMPORT_COLUMNS);
export const MAX_IMPORT_ROWS = 1000;

export type ImportRow = ProspectInput & { line: number; last_interaction_on: string };
export type ImportCheck = { rows: ImportRow[]; errors: { line: number; message: string }[]; unknownColumns: string[]; total: number };

const yes = (v: string) => /^(oui|yes|true|1|x)$/i.test(v.trim());
const headerKey = (h: string) =>
  h.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/** Lit et contrôle un fichier d'import. Les lignes invalides sont listées avec leur numéro (ligne 1 = en-tête). */
export function checkImport(text: string): ImportCheck {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], errors: [{ line: 1, message: "Fichier vide." }], unknownColumns: [], total: 0 };
  const header = table[0].map(headerKey);
  const unknownColumns = header.filter((h) => h && !(h in IMPORT_COLUMNS));
  if (!header.includes("nom_commerce")) {
    return { rows: [], errors: [{ line: 1, message: "Colonne « nom_commerce » introuvable dans l'en-tête." }], unknownColumns, total: 0 };
  }
  const body = table.slice(1);
  if (body.length > MAX_IMPORT_ROWS) {
    return { rows: [], errors: [{ line: 1, message: `Trop de lignes (${body.length}). Maximum ${MAX_IMPORT_ROWS} par fichier.` }], unknownColumns, total: body.length };
  }
  const rows: ImportRow[] = [];
  const errors: { line: number; message: string }[] = [];
  body.forEach((cells, i) => {
    const line = i + 2;
    const raw: Record<string, string> = {};
    header.forEach((h, j) => {
      const field = IMPORT_COLUMNS[h];
      // Les exports Cumul8 protègent « +33… » ou « -1.4 » par une apostrophe (anti-formule) : on la retire.
      if (field) raw[field] = (cells[j] ?? "").trim().replace(/^'(?=[=+\-@])/, "");
    });
    const input = {
      business_name: raw.business_name ?? "", sector: raw.sector ?? "", city: raw.city ?? "", district: raw.district ?? "",
      address: raw.address ?? "", postal_code: raw.postal_code ?? "",
      latitude: (raw.latitude ?? "").replace(",", "."), longitude: (raw.longitude ?? "").replace(",", "."),
      website: normalizeUrl(raw.website ?? ""), instagram: normalizeInstagram(raw.instagram ?? ""),
      phone: raw.phone ?? "", email: (raw.email ?? "").toLowerCase(), contact_name: raw.contact_name ?? "",
      data_source: raw.data_source ?? "", source_url: normalizeUrl(raw.source_url ?? ""),
      verified_on: normalizeDate(raw.verified_on ?? ""), potential: (raw.potential ?? "").toUpperCase(),
      potential_reason: raw.potential_reason ?? "", route: raw.route ?? "",
      source: raw.source || "terrain", stage: STAGE_ALIASES[raw.stage ?? ""] ?? (raw.stage || "a_qualifier"), do_not_contact: yes(raw.do_not_contact ?? ""),
      objections: raw.objections ?? "", notes: raw.notes ?? "", next_action: raw.next_action ?? "", next_action_on: "",
      demo_url: raw.demo_url ? normalizeUrl(raw.demo_url) : "",
      message_variant: raw.message_variant ?? "", lost_reason: raw.lost_reason ?? "", is_test: yes(raw.is_test ?? ""),
    };
    const parsed = prospectSchema.safeParse(input);
    const last = normalizeDate(raw.last_interaction_on ?? "");
    if (!parsed.success) {
      errors.push({ line, message: parsed.error.issues.map((e) => `${String(e.path[0])} : ${e.message}`).join(" ; ") });
    } else if (parsed.data.stage === "abonnement_payant") {
      errors.push({ line, message: "statut « abonnement_payant » : posé uniquement par un admin, pas à l'import" });
    } else if (last && !isoDate.safeParse(last).success) {
      errors.push({ line, message: "derniere_interaction : date AAAA-MM-JJ" });
    } else {
      rows.push({ ...parsed.data, line, last_interaction_on: last });
    }
  });
  return { rows, errors, unknownColumns, total: body.length };
}

/** Lien d'itinéraire (Google Maps), à partir des coordonnées ou de l'adresse. */
export function mapsUrl(p: Pick<Prospect, "latitude" | "longitude" | "address" | "postal_code" | "city" | "business_name">): string | null {
  if (p.latitude != null && p.longitude != null) return `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`;
  const q = [p.business_name, p.address, p.postal_code, p.city].filter(Boolean).join(" ");
  return p.address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}` : null;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, "")}`;
export const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)} %` : "–");
