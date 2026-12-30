import { describe, expect, it } from "vitest";
import { clusters, routeOrder, scoreLead, streetOf, tourLinks, readyNow, needsVisit, type Lead } from "@/lib/prospection";
import { ANGLE_KEYS, anglesFor } from "@/lib/prospection/galeres";
import { ACTIVITIES } from "@/lib/prospection";
import { suggestedKey, variantsFor, buildMessages, canCongratulate, followUpDays, mailtoHref, messageFor } from "@/lib/prospection/messages";
import { bodaccUrl, discover, readNotices, streetLine, toLead, type Company } from "@/lib/prospection/decouverte";
import { CITIES, TRADES } from "@/lib/prospection/villes";
import { parseEnriched, parseOldBase, readStatus } from "@/lib/prospection/import";

const now = new Date("2026-12-23T10:00:00Z");
const lead = (o: Partial<Lead> = {}): Lead => ({
  id: "1", business_name: "Café Test", sector: "coffee_shop", city: "Toulouse", district: null, address: "1 rue des Tests", postal_code: "31000",
  latitude: 43.6, longitude: 1.44, website: null, instagram: "cafe_test", phone: null, email: null, data_source: "Sirene et BODACC", source_url: null, verified_on: null,
  stage: "a_qualifier", opposed_at: null, notes: null, created_at: "2026-12-20", is_test: false, status: "nouveau", siren: null, siret: null, legal_name: null,
  trade_sign: null, naf: null, activity: "coffee_shop", event_type: "reprise", event_on: "2026-12-01", event_source: null, registry_url: null,
  opening_verified: false, opening_on: null, opening_proof: null, opening_note: null, facebook: null, tiktok: null, instagram_confidence: "confirme",
  instagram_evidence: null, instagram_checked_on: null, independent: true, rne_opposition: false, rne_unlocked_at: null, excluded_reason: null, error_note: null,
  messages: {}, last_contact_at: null, last_contact_kind: null, contact_count: 0, next_due: null, ...o,
});

describe("messages", () => {
  it("ne félicite que pour une ouverture au public prouvée et récente", () => {
    const all = (l: Lead) => Object.values(buildMessages(l, now)).join("\n");
    expect(all(lead())).not.toMatch(/félicitations/i);
    expect(all(lead({ event_type: "ouverture" }))).not.toMatch(/félicitations/i);
    expect(buildMessages(lead({ opening_verified: true, opening_on: "2026-12-05" }), now).dm_a).toMatch(/^Bonjour 😊 Félicitations pour votre ouverture !/);
    expect(canCongratulate({ opening_verified: true, opening_on: "2026-06-09", event_on: null }, now)).toBe(false);
    expect(canCongratulate({ opening_verified: true, opening_on: "2027-01-10", event_on: null }, now)).toBe(false);
  });
  it("s'adapte au métier et à la reprise", () => {
    expect(buildMessages(lead(), now).dm_a).toBe("Hello l'équipe 😊 Vous utilisez déjà une carte de fidélité pour les clients qui viennent régulièrement prendre leur café ?");
    expect(buildMessages(lead({ activity: "fast_food", event_type: null }), now).dm_a).toBe("Bonjour 😊 Petite question, vous proposez déjà une carte de fidélité à vos clients réguliers ?");
    expect(buildMessages(lead({ activity: "restaurant" }), now).dm_a).toBe("Bonjour 😊 Vous avez déjà prévu un système de fidélité pour vos habitués ?");
    expect(buildMessages(lead({ activity: "restaurant", event_type: null }), now).dm_a).toBe("Bonjour 😊 Vous avez déjà mis en place un système de fidélité pour vos habitués ?");
  });
  it("n'a ni prénom, ni ville, ni NFC, et s'identifie avec refus et origine dans les emails", () => {
    for (const activity of ["coffee_shop", "fast_food", "restaurant", "bar", "onglerie", "autre"]) for (const v of [true, false]) {
      const m = buildMessages(lead({ activity, opening_verified: v, opening_on: "2026-12-05" }), now);
      expect(Object.values(m).join("\n")).not.toMatch(/kader|cheick|doumbouya|toulouse|nfc|plaque|undefined|—/i);
      for (const k of ["email_a", "email_b", "email_c"] as const) {
        expect(m[k]).toMatch(/L'équipe Cumul8/); expect(m[k]).toMatch(/registres publics/); expect(m[k]).toMatch(/« stop »/);
      }
      for (const k of ["dm_a", "dm_b", "dm_c"] as const) expect(m[k]).not.toMatch(/https?:/);
    }
  });
  it("propose des galères propres au métier, une seule question par DM, sans lien ni promesse chiffrée", () => {
    const seen = new Set<string>();
    for (const activity of Object.keys(ACTIVITIES)) {
      const l = lead({ activity });
      expect(anglesFor(activity).length).toBeGreaterThanOrEqual(3);
      const m = buildMessages(l, now);
      for (const a of ANGLE_KEYS) {
        expect(m[`dm_${a}`].split("?").length - 1).toBe(1);
        expect(m[`dm_${a}`]).toMatch(/Cumul8/); expect(m[`dm_${a}`]).toMatch(/nous ne vous écrirons plus/);
        expect(m[`dm_${a}`]).not.toMatch(/https?:|€|%/);
        expect(m[`dm_${a}`].length).toBeLessThan(480);
        expect(m[`email_${a}`]).toMatch(/« stop »/);
      }
      for (const k of variantsFor(l, "dm").filter((x) => !/relance|_[abc]$/.test(x))) seen.add(m[k]);
      expect(variantsFor(l, "dm")).toContain(suggestedKey(l, "dm", now));
      expect(variantsFor(l, "email")).toContain(suggestedKey(l, "email", now));
    }
    expect(seen.size).toBeGreaterThan(60);
    expect(suggestedKey(lead({ opening_verified: true, opening_on: "2026-12-05" }), "dm", now)).toBe("dm_a");
    expect(suggestedKey(lead({ contact_count: 1 }), "dm", now)).toBe("relance_4");
    expect(new Set(["Aa", "Ab", "Ac", "Ad"].map((business_name) => suggestedKey(lead({ business_name }), "dm", now))).size).toBeGreaterThan(2);
  });
  it("mise sur le bénéfice : jamais de carte à montrer, lien d'essai suivi dès la relance", () => {
    for (const activity of Object.keys(ACTIVITIES)) {
      const m = buildMessages(lead({ activity }), now);
      expect(Object.values(m).join("\n")).not.toMatch(/ressembler|montr(e|er|ions) |maquette|visuel/i);
      expect(m.relance_4).toContain("utm_source=instagram&utm_medium=dm&utm_campaign=prospection");
    }
  });
  it("garde la version modifiée, prépare un mailto complet et s'arrête après deux relances", () => {
    expect(messageFor(lead({ messages: { dm_a: "Le mien" } }), "dm_a", now)).toBe("Le mien");
    const u = new URL(mailtoHref("a+b@exemple.fr", "Objet & test", "Ligne 1\nÉté ?"));
    expect(decodeURIComponent(u.pathname)).toBe("a+b@exemple.fr");
    expect(u.search).toBe("?subject=Objet%20%26%20test&body=Ligne%201%0D%0A%C3%89t%C3%A9%20%3F");
    expect([0, 1, 2, 3].map(followUpDays)).toEqual([4, 6, null, null]);
  });
});

describe("score et files", () => {
  it("totalise sur 100 et explique chaque ligne", () => {
    const s = scoreLead(lead({ opening_verified: true, opening_on: "2026-12-05" }), now);
    expect(s.total).toBe(100);
    expect(s.lines.reduce((a, l) => a + l.max, 0)).toBe(100);
    expect(s.lines.every((l) => l.why.length > 10 && l.points <= l.max)).toBe(true);
    expect(scoreLead(lead(), now).total).toBeLessThan(s.total);
    expect(scoreLead(lead({ instagram_confidence: "probable" }), now).total).toBe(scoreLead(lead(), now).total - 8);
  });
  it("sépare message et visite, et ne bloque que l'opposition directe", () => {
    expect(readyNow(lead())).toBe(true);
    expect(readyNow(lead({ rne_opposition: true }))).toBe(true);
    expect(needsVisit(lead({ rne_opposition: true }))).toBe(false);
    expect(readyNow(lead({ opposed_at: "2026-12-23" }))).toBe(false);
    expect(needsVisit(lead({ instagram: null }))).toBe(true);
    expect(needsVisit(lead({ opposed_at: "2026-12-23", instagram: null }))).toBe(false);
  });
});

describe("terrain", () => {
  it("lit la rue, regroupe à pied, ordonne et découpe les itinéraires", () => {
    expect(streetOf("54B rue d'Alsace-Lorraine")).toBe("Rue d'Alsace-Lorraine");
    expect(streetOf("9 ter rue des Lois")).toBe("Rue des Lois");
    expect(streetOf(null)).toBe("Rue inconnue");
    const p = (id: string, latitude: number | null) => ({ id, latitude, longitude: latitude && 1.44 });
    const pts = [p("a", 43.6), p("c", 43.63), p("b", 43.601), p("x", null)];
    expect(clusters(pts).map((g) => g.map((x) => x.id))).toEqual([["a", "b"], ["c"]]);
    expect(routeOrder(pts).map((x) => x.id)).toEqual(["a", "b", "c", "x"]);
    const links = tourLinks(Array.from({ length: 12 }, (_, i) => lead({ address: `${i} rue X` })));
    expect(links).toHaveLength(2);
    expect(new URL(links[0]).searchParams.get("waypoints")!.split("|")).toHaveLength(9);
    expect(new URL(links[1]).searchParams.get("origin")).toContain("9 rue X");
  });
});

describe("recherche de nouveaux commerces", () => {
  const [toulouse] = CITIES;
  const [resto] = TRADES;
  const etab = (o = {}) => ({ siret: "11111111100011", adresse: "61 RUE DES TESTS 31000 TOULOUSE", code_postal: "31000", commune: "31555", libelle_commune: "TOULOUSE",
    activite_principale: "56.10C", liste_enseignes: ["TEST BURGER"], nom_commercial: null, date_creation: "2026-12-01", etat_administratif: "A", latitude: "43.604436965", longitude: "1.4393", ...o });
  const company = (o: Partial<Company> = {}): Company => ({ siren: "111111111", nom_complet: "TEST SAS", nom_raison_sociale: "TEST SAS", nature_juridique: "5710", etat_administratif: "A", opposition_diffusion_commerciale: true, siege: etab(), ...o });
  const notice = { siren: "111111111", name: "TEST SAS", kind: "ouverture" as const, date: "2026-12-20", url: "" };
  // Forme réelle d'une annonce de vente BODACC (valeurs fictives) : l'acheteur est la première entreprise de « registre ».
  const sale = { registre: ["111111111", "111 111 111", "222222222", "222 222 222"], familleavis: "vente", dateparution: "2026-12-20", commercant: "TEST SAS, ANCIEN",
    listepersonnes: '{"personne": {"typePersonne": "pm", "denomination": "TEST SAS"}}', acte: '{"vente": {"categorieVente": "Achat d\'un fonds"}}', url_complete: "https://www.bodacc.fr/x" };

  it("lit les annonces réelles : acheteur, type, sans répétition", () => {
    const n = readNotices([sale, sale, { registre: ["333333333"], familleavis: "creation", dateparution: "2026-12-19", acte: "{}" }, { registre: null }]);
    expect(n.map((x) => [x.siren, x.kind, x.date])).toEqual([["111111111", "reprise", "2026-12-20"], ["333333333", "ouverture", "2026-12-19"]]);
    expect(decodeURIComponent(bodaccUrl(toulouse, resto, "2026-12-01"))).toContain("dateparution>=date'2026-12-01'");
  });
  it("garde les commerces identifiables et écarte le bruit", () => {
    expect(toLead(company(), notice, toulouse, resto, "2026-12-23")).toMatchObject({ business_name: "TEST BURGER", activity: "smash_burger", address: "61 rue des Tests", rne_opposition: true, status: "a_rechercher" });
    expect(toLead(company({ siege: etab({ activite_principale: "53.20Z" }) }), notice, toulouse, resto, "x")).toBeNull();
    expect(toLead(company({ siege: etab({ commune: "31069" }) }), notice, toulouse, resto, "x")).toBeNull();
    expect(toLead(company({ siege: etab({ adresse: "APPT 480 25 ALLEE DES TESTS 31300 TOULOUSE" }) }), notice, toulouse, resto, "x")).toBeNull();
    expect(toLead(company({ etat_administratif: "F" }), notice, toulouse, resto, "x")).toBeNull();
    expect(toLead(company({ nature_juridique: "1000", siege: etab({ liste_enseignes: null }) }), notice, toulouse, resto, "x")).toBeNull();
    expect(toLead(company({ nature_juridique: "1000" }), notice, toulouse, resto, "x")?.legal_name).toBe("");
    expect(streetLine("13 RUE D'ALSACE-LORRAINE 31000 TOULOUSE", "31000")).toBe("13 rue d'Alsace-Lorraine");
  });
  it("cherche l'établissement local quand le siège est ailleurs, et survit à une panne partielle", async () => {
    const calls: string[] = [];
    const get = async (url: string) => {
      calls.push(url);
      if (url.includes("bodacc")) return { total_count: 2, results: [sale, { registre: ["333333333"], familleavis: "creation", dateparution: "2026-12-19", acte: "{}" }] };
      if (url.includes("q=333333333")) throw new Error("HTTP 500");
      if (url.includes("code_commune")) return { results: [company({ siege: etab({ commune: "75101" }), matching_etablissements: [etab({ siret: "11111111100029" })] })] };
      return { results: [company({ siege: etab({ commune: "75101" }) })] };
    };
    const r = await discover(toulouse, resto, "2026-12-01", "2026-12-23", get, 0);
    expect(r).toMatchObject({ notices: 2, failed: 1, ignored: 0, truncated: false });
    expect(r.leads[0]).toMatchObject({ siret: "11111111100029", event_type: "reprise" });
  });
});

describe("fichiers", () => {
  it("lit l'ancienne base ReplyPro avec des en-têtes souples", () => {
    const r = parseOldBase("Entreprise;E-mail;Téléphone;Statut;Date d'envoi;Truc\nCafé A;A@Exemple.FR;0561000000;Envoyé;01/11/2026;x\nCafé B;pas-un-email;;STOP;;\nCafé C;;;;;\n;;;;;y");
    expect(r.rows.map((x) => [x.business_name, x.email, x.status, x.last_contact_on])).toEqual([
      ["Café A", "a@exemple.fr", "email_envoye", "2026-11-01"], ["Café B", "", "ne_plus_contacter", ""], ["Café C", "", "email_envoye", ""]]);
    expect(r.errors).toHaveLength(1);
    expect(r.ignored).toEqual(["Truc"]);
    expect(parseOldBase("a;b\n1;2").errors[0].message).toMatch(/nom/);
    expect([readStatus("Pas intéressé", "nouveau"), readStatus("Non contacté", "email_envoye"), readStatus("A répondu", "nouveau")]).toEqual(["non_interesse", "a_contacter", "a_repondu"]);
  });
  it("refuse un JSON étranger et signale les lignes fausses", () => {
    expect(parseEnriched("{").errors).toHaveLength(1);
    expect(parseEnriched('{"prospects":[]}').errors).toHaveLength(1);
    const r = parseEnriched(JSON.stringify({ format: "cumul8-prospection-1", prospects: [{ business_name: "Bon", activity: "sushi" }, { business_name: "Mauvais", facebook: "https://faux.com/facebook.com/" }] }));
    expect(r.rows[0].sector).toBe("fast_food");
    expect(r.errors[0].line).toBe(2);
  });
});
