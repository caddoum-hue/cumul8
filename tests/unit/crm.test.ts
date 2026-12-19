import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { checkImport, mapsUrl, normalizeInstagram, parseCsv, STAGES, EXPORT_HEADER } from "@/lib/crm";
import { toCsv } from "@/lib/csv";

const HEADER = "nom_commerce,secteur,ville,quartier,adresse,code_postal,latitude,longitude,site_internet,instagram,telephone_pro,email_pro,source_nom,source_url,date_verification,potentiel,justification_potentiel,tournee,canal_acquisition,statut,commercial,derniere_interaction,prochaine_action,objections,notes,lien_demo,opposition_prospection";

describe("CRM : lecture CSV", () => {
  it("14 statuts dans l'ordre du pipeline", () => {
    expect(STAGES.map(([k]) => k)).toEqual(["a_qualifier", "a_contacter", "contacte", "reponse_recue", "interesse", "demo_demandee", "demo_envoyee", "demo_realisee", "essai_active", "premier_client", "actif", "abonnement_payant", "perdu", "ne_plus_contacter"]);
  });

  it("guillemets, virgules et retours à la ligne dans une cellule ; BOM ; point-virgule détecté", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n')).toEqual([["a", "b"], ['x, "y"', "1\n2"]]);
    expect(parseCsv("a;b\n1;2,5\n")).toEqual([["a", "b"], ["1", "2,5"]]);
  });

  it("contrôle ligne à ligne, normalise Instagram, site et dates, signale les erreurs avec leur numéro", () => {
    const csv = [HEADER,
      'Chez Paul,pizzeria,Toulouse,Carmes,3 rue X,31000,43.6,"1,44",chezpaul.fr,https://www.instagram.com/chez.paul/,05 61 00 00 00,Contact@ChezPaul.fr,Site,https://chezpaul.fr,16/12/2026,a,"note 4,5",T1,,,,2026-12-10,Passer,,,,oui',
      ",pizzeria,,,,,,,,,,,,,,,,,,,,,,,,,",
      "Mauvais,pizzeria,,,,3100,,,,,,,,,,,,,,inconnu,,,,,,,",
      "Payant,pizzeria,,,,,,,,,,,,,,,,,,abonnement_payant,,,,,,,",
    ].join("\n");
    const r = checkImport(csv);
    expect(r.total).toBe(4);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({ line: 2, instagram: "chez.paul", website: "https://chezpaul.fr", email: "contact@chezpaul.fr", verified_on: "2026-12-16",
      potential: "A", longitude: "1.44", source: "terrain", stage: "a_qualifier", do_not_contact: true, last_interaction_on: "2026-12-10" });
    expect(r.errors.map((e) => e.line)).toEqual([3, 4, 5]);
    expect(r.errors[1].message).toMatch(/code postal/);
    expect(r.errors[1].message).toMatch(/statut inconnu/);
  });

  it("en-tête sans nom_commerce refusé ; colonnes inconnues signalées ; aller-retour export → import", () => {
    expect(checkImport("nom,ville\nX,Y").errors[0].message).toMatch(/nom_commerce/);
    const exported = toCsv(EXPORT_HEADER, [EXPORT_HEADER.map((h) => ({ nom_commerce: "Café Rond", telephone_pro: "+33 5 61 00 00 00", statut: "contacte", canal_acquisition: "dm_instagram" } as Record<string, string>)[h] ?? "")]);
    const back = checkImport(exported + "");
    expect(back.errors).toEqual([]);
    expect(back.rows[0]).toMatchObject({ business_name: "Café Rond", phone: "+33 5 61 00 00 00", stage: "contacte", source: "dm_instagram" });
    expect(checkImport(`${HEADER},inconnue\nX Y,,,,,,,,,,,,,,,,,,,,,,,,,,,z`).unknownColumns).toEqual(["inconnue"]);
  });

  it("le fichier de la base de prospects s'importe sans erreur (s'il est présent)", () => {
    const path = "/mnt/project-files/cumul8/prospection/prospects-toulouse.csv";
    if (!existsSync(path)) return;
    const r = checkImport(readFileSync(path, "utf8"));
    expect(r.errors).toEqual([]);
    expect(r.rows.length).toBeGreaterThan(0);
  });

  it("Instagram et itinéraire", () => {
    expect(normalizeInstagram("@le_cafe")).toBe("le_cafe");
    expect(mapsUrl({ latitude: 43.6, longitude: 1.44, address: null, postal_code: null, city: null, business_name: "X" })).toContain("43.6,1.44");
    expect(mapsUrl({ latitude: null, longitude: null, address: null, postal_code: null, city: "Toulouse", business_name: "X" })).toBeNull();
  });
});
