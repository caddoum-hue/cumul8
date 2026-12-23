// Lecture des fichiers : fiches enrichies (JSON Cumul8) et ancienne base ReplyPro (CSV, en-têtes souples).
import { z } from "zod";
import { normalizeDate, normalizeInstagram, normalizeUrl, parseCsv } from "@/lib/crm";
import { ACTIVITIES, STATUS_KEYS } from ".";

const s = (max: number) => z.string().trim().max(max).optional();
const date = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional();
const link = z.union([z.literal(""), z.string().max(500).regex(/^https?:\/\/[^\s]+\.[^\s]+$/i)]).optional();
const on = (domain: string) => z.union([z.literal(""), z.string().max(300).regex(new RegExp(`^https://([a-z0-9-]+\\.)*${domain}\\.com/\\S*$`, "i"))]).optional();
const tri = z.union([z.boolean(), z.null()]).optional();
const activity = z.union([z.literal(""), z.string().refine((a) => a in ACTIVITIES, "activité inconnue")]).optional();

/** Champs modifiables depuis la fiche. */
const editable = {
  business_name: z.string().trim().min(2).max(120),
  activity, address: s(200), postal_code: z.union([z.literal(""), z.string().regex(/^\d{5}$/, "code postal à 5 chiffres")]).optional(), city: s(80), district: s(80),
  instagram: z.union([z.literal(""), z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "compte Instagram invalide")]).optional(),
  instagram_confidence: z.enum(["", "confirme", "probable", "introuvable"]).optional(), instagram_evidence: s(400), instagram_checked_on: date,
  email: z.union([z.literal(""), z.string().max(160).email("email invalide")]).optional(),
  phone: z.union([z.literal(""), z.string().max(30).regex(/^[0-9+ .()-]{9,}$/, "téléphone invalide")]).optional(),
  website: link, facebook: on("facebook"), tiktok: on("tiktok"),
  event_type: z.enum(["", "ouverture", "reprise"]).optional(), event_on: date,
  opening_verified: z.boolean().optional(), opening_on: date, opening_proof: link, opening_note: s(300),
  independent: tri, legal_name: s(200), notes: s(2000),
};
export const editSchema = z.object(editable).partial().strict();
export type LeadEdit = z.infer<typeof editSchema>;

/** Ligne d'import (toute origine). Les clés inconnues sont retirées. */
export const leadRowSchema = z.object({
  ...editable,
  sector: s(40), trade_sign: s(200), siren: z.string().regex(/^\d{9}$/).optional(), siret: z.string().regex(/^\d{14}$/).optional(), naf: s(10),
  latitude: z.union([z.literal(""), z.string().regex(/^-?\d{1,2}(\.\d+)?$/)]).optional(), longitude: z.union([z.literal(""), z.string().regex(/^-?\d{1,3}(\.\d+)?$/)]).optional(),
  event_source: s(160), registry_url: link, data_source: s(120), source_url: link, verified_on: date,
  rne_opposition: tri, excluded_reason: s(200), status: z.enum(STATUS_KEYS).optional(), last_contact_on: date,
});
export type LeadRow = z.infer<typeof leadRowSchema>;
export type Parsed = { rows: LeadRow[]; errors: { line: number; message: string }[] };
export const MAX_ROWS = 1000;

function check(raw: unknown[], firstLine: number): Parsed {
  const rows: LeadRow[] = [];
  const errors: Parsed["errors"] = [];
  raw.forEach((r, i) => {
    const p = leadRowSchema.safeParse(r);
    if (!p.success) return errors.push({ line: i + firstLine, message: p.error.issues.map((e) => `${e.path.join(".")} : ${e.message}`).join(" ; ") });
    const a = p.data.activity;
    rows.push({ ...p.data, sector: p.data.sector || (a ? ACTIVITIES[a].sector : ""), event_on: p.data.event_on ?? "" });
  });
  return { rows, errors };
}
const fail = (message: string): Parsed => ({ rows: [], errors: [{ line: 1, message }] });

export function parseEnriched(text: string): Parsed {
  let j: unknown;
  try { j = JSON.parse(text); } catch { return fail("Fichier JSON illisible."); }
  const list = (j as { format?: string; prospects?: unknown[] }) ?? {};
  if (list.format !== "cumul8-prospection-1" || !Array.isArray(list.prospects)) return fail("Ce fichier n'est pas un export de prospection Cumul8.");
  if (list.prospects.length > MAX_ROWS) return fail(`Maximum ${MAX_ROWS} fiches par fichier.`);
  return check(list.prospects, 1);
}

const key = (h: string) => h.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const ALIASES: Record<string, string[]> = {
  business_name: ["nom_commerce", "nom_du_commerce", "nom_commercial", "commerce", "etablissement", "entreprise", "societe", "business_name", "business", "company", "name", "nom"],
  email: ["email_pro", "email", "e_mail", "mail", "adresse_email", "email_address"],
  phone: ["telephone_pro", "telephone", "tel", "phone", "mobile", "phone_number"],
  instagram: ["instagram", "compte_instagram", "ig", "insta"], facebook: ["facebook", "page_facebook"],
  website: ["site_internet", "site_web", "site", "website", "url"], address: ["adresse", "address", "rue"],
  postal_code: ["code_postal", "cp", "postal_code", "zip"], city: ["ville", "city", "commune"], siret: ["siret"], notes: ["notes", "note", "commentaire", "commentaires", "comment"],
  state: ["statut", "status", "etat", "reponse"], contacted: ["date_contact", "date_d_envoi", "date_envoi", "dernier_contact", "derniere_interaction", "contacte_le", "last_contacted", "sent_at", "date"],
  opposed: ["opposition", "opposition_prospection", "ne_plus_contacter", "desinscrit", "desabonne", "unsubscribed", "stop"],
};
const yes = (v: string) => /^(oui|yes|true|vrai|1|x)$/i.test(v.trim());
const plain = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Statut lu en clair dans l'ancienne base. fallback : ce que Kader choisit pour les lignes sans statut. */
export function readStatus(state: string, fallback: LeadRow["status"]): LeadRow["status"] {
  const t = plain(state);
  if (/stop|ne plus|desinscri|desabonn|unsub|oppos/.test(t)) return "ne_plus_contacter";
  if (/pas interesse|non interesse|refus|perdu|not interested|lost/.test(t)) return "non_interesse";
  if (/non contacte|pas contacte|a contacter|nouveau|new|to contact/.test(t)) return "a_contacter";
  if (/interesse|interested|client|gagne|won/.test(t)) return "interesse";
  if (/repondu|reponse|repli/.test(t)) return "a_repondu";
  if (/contact|envoy|sent|relanc/.test(t)) return "email_envoye";
  return fallback;
}

export function parseOldBase(text: string, fallback: LeadRow["status"] = "email_envoye"): Parsed & { ignored: string[] } {
  const table = parseCsv(text);
  if (table.length < 2) return { ...fail("Fichier vide."), ignored: [] };
  const header = table[0].map(key);
  const used = new Set<number>();
  const col: Record<string, number> = {};
  for (const [field, names] of Object.entries(ALIASES)) {
    const at = names.map((n) => header.indexOf(n)).find((i) => i >= 0 && !used.has(i));
    if (at !== undefined) { col[field] = at; used.add(at); }
  }
  const ignored = table[0].filter((_, i) => !used.has(i) && header[i]);
  if (col.business_name === undefined) return { ...fail("Aucune colonne de nom reconnue (nom, commerce, entreprise…)."), ignored };
  if (table.length - 1 > MAX_ROWS) return { ...fail(`Maximum ${MAX_ROWS} lignes par fichier.`), ignored };
  const raw = table.slice(1).map((cells) => {
    const g = (f: string) => (col[f] === undefined ? "" : (cells[col[f]] ?? "").trim().replace(/^'(?=[=+\-@])/, ""));
    const when = normalizeDate(g("contacted").slice(0, 10));
    const fb = normalizeUrl(g("facebook"));
    const valid = (field: keyof typeof editable, v: string) => (editable[field].safeParse(v).success ? v : "");
    return {
      business_name: g("business_name"), address: g("address").slice(0, 200), city: g("city").slice(0, 80), notes: g("notes").slice(0, 2000),
      // Une coordonnée mal formée est laissée vide plutôt que de bloquer la ligne : le nom suffit pour éviter un doublon.
      email: valid("email", g("email").toLowerCase()), phone: valid("phone", g("phone")), instagram: valid("instagram", normalizeInstagram(g("instagram"))),
      website: valid("website", normalizeUrl(g("website"))), facebook: valid("facebook", fb), postal_code: valid("postal_code", g("postal_code")),
      ...(/^\d{14}$/.test(g("siret").replace(/\s/g, "")) ? { siret: g("siret").replace(/\s/g, ""), siren: g("siret").replace(/\s/g, "").slice(0, 9) } : {}),
      data_source: "Ancienne base ReplyPro", status: yes(g("opposed")) ? "ne_plus_contacter" : readStatus(g("state"), fallback),
      last_contact_on: /^\d{4}-\d{2}-\d{2}$/.test(when) ? when : "",
    };
  });
  return { ...check(raw, 2), ignored };
}
