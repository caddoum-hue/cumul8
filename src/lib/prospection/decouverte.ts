// Recherche de nouveaux commerces dans deux sources publiques gratuites et sans clé (Licence Ouverte 2.0) :
// BODACC (créations et ventes de fonds) puis API Recherche d'entreprises (Sirene et registre). Pistia n'est pas interrogé.
import type { City, Trade } from "./villes";

const BODACC = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records";
const SIRENE = "https://recherche-entreprises.api.gouv.fr/search";

export type Notice = { siren: string; name: string; kind: "ouverture" | "reprise"; date: string; url: string };
export type Found = {
  business_name: string; legal_name: string; trade_sign: string; siren: string; siret: string; naf: string; activity: string; sector?: string;
  address: string; postal_code: string; city: string; latitude: string; longitude: string;
  event_type: "ouverture" | "reprise"; event_on: string; event_source: string; registry_url: string; source_url: string; data_source: string;
  verified_on: string; rne_opposition: boolean | null; status: "a_rechercher"; instagram_confidence?: "introuvable";
};
type Etab = {
  siret: string; adresse: string | null; code_postal: string | null; commune: string | null; libelle_commune: string | null; activite_principale: string | null;
  liste_enseignes: string[] | null; nom_commercial: string | null; date_creation: string | null; etat_administratif: string | null;
  latitude: string | null; longitude: string | null; statut_diffusion_etablissement?: string | null;
};
export type Company = {
  siren: string; nom_complet: string | null; nom_raison_sociale: string | null; nature_juridique: string | null; etat_administratif: string | null;
  statut_diffusion?: string | null; opposition_diffusion_commerciale?: boolean | null; siege: Etab | null; matching_etablissements?: Etab[] | null;
};

export function bodaccUrl(city: City, trade: Trade, since: string, offset = 0): string {
  const words = trade.words.map((w) => `search(listeetablissements,"${w}") or search(acte,"${w}")`).join(" or ");
  const where = `numerodepartement="${city.departement}" and ville like "${city.label}" and dateparution>=date'${since}' and (familleavis="creation" or familleavis="vente" or familleavis="immatriculation") and (${words})`;
  return `${BODACC}?${new URLSearchParams({ where, order_by: "dateparution desc", limit: "100", offset: String(offset) })}`;
}

const obj = (v: unknown): Record<string, unknown> => {
  if (typeof v === "string") { try { return obj(JSON.parse(v)); } catch { return {}; } }
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
};
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/** Annonces → entreprises concernées (l'acheteur pour une vente), une fois chacune, la plus récente d'abord. */
export function readNotices(records: Record<string, unknown>[]): Notice[] {
  const out = new Map<string, Notice>();
  for (const r of records) {
    const person = obj(obj(r.listepersonnes).personne);
    // « registre » contient le SIREN avec ou sans espaces, parfois répété sous deux formes ou plusieurs parties.
    const siren = String(r.registre ?? "").split(",").map(digits).find((s) => s.length === 9)
      ?? [digits(obj(person.numeroImmatriculation).numeroIdentification)].find((s) => s.length === 9);
    if (!siren || out.has(siren)) continue;
    // Entrepreneur individuel (personne physique) : écarté, sauf enseigne vérifiée plus loin côté Sirene.
    const acte = JSON.stringify(r.acte ?? "").toLowerCase();
    const sale = r.familleavis === "vente" || /achat|acquis|cession|pr[ée]c[ée]dent (propri[ée]taire|exploitant)/.test(acte + JSON.stringify(r.listeprecedentproprietaire ?? "").toLowerCase());
    out.set(siren, {
      siren, name: String(person.denomination ?? r.commercant ?? ""), kind: sale ? "reprise" : "ouverture",
      date: String(r.dateparution ?? "").slice(0, 10), url: typeof r.url_complete === "string" && r.url_complete.startsWith("https://") ? r.url_complete : "",
    });
  }
  return [...out.values()];
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
/** « 61 RUE PARGAMINIERES 31000 TOULOUSE » → « 61 rue Pargaminieres ». */
export function streetLine(address: string, postal: string): string {
  const s = clean(postal && address.includes(postal) ? address.slice(0, address.indexOf(postal)) : address).toLowerCase();
  const small = new Set(["rue", "avenue", "boulevard", "place", "allee", "allees", "route", "chemin", "impasse", "quai", "de", "du", "des", "la", "le", "les", "et", "bis", "ter", "esplanade", "square", "cours"]);
  return s.split(" ").map((w) => (small.has(w) ? w : w.replace(/(^|[-'’])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase()))).join(" ").replace(/\bD'(?=[A-ZÀ-Ÿ])/g, "d'").replace(/\bL'(?=[A-ZÀ-Ÿ])/g, "l'");
}

const GUESS: [RegExp, string][] = [
  [/bubble|boba/, "bubble_tea"], [/matcha/, "matcha"], [/cookie|patisser|p[âa]tisser/, "patisserie_cookies"], [/coffee|caf[ée]|expresso|espresso|torr[ée]f/, "coffee_shop"],
  [/salon de th|tea room/, "salon_the"], [/brunch/, "brunch"], [/smash|burger/, "smash_burger"], [/kebab|doner|berliner/, "kebab"], [/tacos/, "tacos"],
  [/sushi|maki/, "sushi"], [/pizz/, "pizzeria"], [/barb(er|ier)/, "barbershop"], [/ongle|nail/, "onglerie"], [/sandwich|panini|bagel/, "sandwicherie"], [/boulang/, "boulangerie"],
];
export const guessActivity = (name: string, fallback: string) => GUESS.find(([re]) => re.test(name.toLowerCase()))?.[1] ?? fallback;

/** Fiche Sirene + annonce → prospect, ou null si ce n'est pas un commerce identifiable du métier et de la ville. */
export function toLead(c: Company, n: Notice, city: City, trade: Trade, today: string): Found | null {
  if (c.siren !== n.siren || (c.etat_administratif && c.etat_administratif !== "A") || c.statut_diffusion === "P") return null;
  const all = [...(c.matching_etablissements ?? []), ...(c.siege ? [c.siege] : [])]
    .filter((e) => e.commune && city.communes.includes(e.commune) && e.etat_administratif !== "F" && e.statut_diffusion_etablissement !== "P" && e.activite_principale && e.activite_principale in trade.naf);
  // Plusieurs adresses : la plus récemment créée est celle de l'annonce.
  const e = all.sort((a, b) => (b.date_creation ?? "").localeCompare(a.date_creation ?? ""))[0];
  // « APPT 12 … » : domicile de l'entreprise, pas un commerce où passer.
  if (!e?.siret || !e.adresse || /^\[ND\]|\bAPP(T|ARTEMENT)?\b/i.test(e.adresse)) return null;
  const sign = clean(e.nom_commercial || e.liste_enseignes?.[0] || "");
  // Entrepreneur individuel sans enseigne : nom d'une personne, pas un commerce identifiable (souvent un livreur).
  if (c.nature_juridique === "1000" && !sign) return null;
  const legal = clean(c.nom_raison_sociale || c.nom_complet || n.name);
  const name = sign || legal;
  if (!name) return null;
  return {
    business_name: name.slice(0, 120), legal_name: c.nature_juridique === "1000" ? "" : legal.slice(0, 200), trade_sign: sign.slice(0, 200),
    siren: c.siren, siret: e.siret, naf: e.activite_principale!, activity: guessActivity(`${name} ${legal}`, trade.naf[e.activite_principale!]),
    address: streetLine(e.adresse, e.code_postal ?? ""), postal_code: e.code_postal ?? "", city: city.label,
    latitude: e.latitude ? Number(e.latitude).toFixed(6) : "", longitude: e.longitude ? Number(e.longitude).toFixed(6) : "",
    event_type: n.kind, event_on: n.date, event_source: "BODACC et Sirene", data_source: "Sirene et BODACC",
    registry_url: `https://annuaire-entreprises.data.gouv.fr/entreprise/${c.siren}`, source_url: n.url || `https://annuaire-entreprises.data.gouv.fr/entreprise/${c.siren}`,
    verified_on: today, rne_opposition: c.opposition_diffusion_commerciale ?? null, status: "a_rechercher",
  };
}

type Fetcher = (url: string) => Promise<unknown>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Une nouvelle tentative si le service demande de ralentir. */
export const fetchJson: Fetcher = async (url) => {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (r.ok) return r.json();
    if (i >= 2 || (r.status !== 429 && r.status < 500)) throw new Error(`HTTP ${r.status}`);
    await wait(1000 * Math.min(Number(r.headers.get("retry-after")) || i + 1, 5));
  }
};

export type Discovery = { leads: Found[]; notices: number; ignored: number; failed: number; truncated: boolean };
export const MAX_COMPANIES = 120;
/** La page est coupée à 120 s : au-delà de ce délai, on enregistre ce qui est trouvé (grandes villes). */
const BUDGET_MS = 85_000;

/** Interroge BODACC depuis une date, puis Sirene entreprise par entreprise (5 par seconde environ, sous la limite publique de 7). */
export async function discover(city: City, trade: Trade, since: string, today: string, get: Fetcher = fetchJson, pause = 210): Promise<Discovery> {
  const start = Date.now();
  let late = false;
  const records: Record<string, unknown>[] = [];
  let total = 0;
  for (let offset = 0; offset < 300; offset += 100) {
    const page = (await get(bodaccUrl(city, trade, since, offset))) as { total_count?: number; results?: Record<string, unknown>[] };
    total = page.total_count ?? 0;
    records.push(...(page.results ?? []));
    if (records.length >= total || !page.results?.length) break;
  }
  const notices = readNotices(records);
  const todo = notices.slice(0, MAX_COMPANIES);
  const leads: Found[] = [];
  let ignored = 0;
  let failed = 0;
  for (const n of todo) {
    if (Date.now() - start > BUDGET_MS) { late = true; break; }
    try {
      const search = async (q: string, extra: Record<string, string> = {}) => {
        const j = (await get(`${SIRENE}?${new URLSearchParams({ q, ...extra })}`)) as { results?: Company[] };
        await wait(pause);
        return j.results?.find((c) => c.siren === n.siren);
      };
      let c = await search(n.siren);
      let lead = c ? toLead(c, n, city, trade, today) : null;
      // Siège ailleurs ou sans rapport : la recherche par nom dans la commune donne l'établissement local.
      if (c && !lead && c.nature_juridique !== "1000") {
        const name = c.nom_raison_sociale || c.nom_complet;
        if (name) c = await search(name, { code_commune: city.communes.join(","), limite_matching_etablissements: "20", per_page: "25" });
        lead = c ? toLead(c, n, city, trade, today) : null;
      }
      if (lead) leads.push(lead); else ignored++;
    } catch { failed++; }
  }
  return { leads, notices: notices.length, ignored, failed, truncated: late || notices.length > MAX_COMPANIES || total > records.length };
}
