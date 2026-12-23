import { describe, it, expect } from "vitest";
import { bonneNouvelle, demarrageTermine, etapesDemarrage, type Accueil, type EtatDemarrage } from "@/lib/demarrage";

const etat = (x: Partial<EtatDemarrage> = {}): EtatDemarrage => ({ status: "draft", designVersion: 1, cartes: 0, tampons: 0, kit: false, recompense: "8 tampons = un café offert", ...x });
const faites = (e: EtatDemarrage) => etapesDemarrage("abc", e).filter((x) => x.faite).map((x) => x.cle);
const ouvertes = (e: EtatDemarrage) => etapesDemarrage("abc", e).filter((x) => x.disponible && !x.faite).map((x) => x.cle);

describe("étapes de démarrage", () => {
  it("se cochent toutes seules dans l'ordre d'usage", () => {
    expect(faites(etat())).toEqual(["compte", "recompense"]);
    // La personnalisation n'est pas obligatoire : l'activation reste possible sans elle.
    expect(ouvertes(etat())).toEqual(["carte", "activation"]);
    expect(faites(etat({ designVersion: 2 }))).toEqual(["compte", "recompense", "carte"]);
    expect(ouvertes(etat({ status: "active", designVersion: 2 }))).toEqual(["affiche", "client", "tampon"]);
    expect(faites(etat({ status: "active", designVersion: 2, kit: true }))).toEqual(["compte", "recompense", "carte", "activation", "affiche"]);
    expect(ouvertes(etat({ status: "active", designVersion: 2, cartes: 1 }))).toEqual(["tampon"]);
  });
  it("s'arrêtent au premier tampon", () => {
    expect(demarrageTermine(etat({ status: "active", cartes: 3 }))).toBe(false);
    expect(demarrageTermine(etat({ status: "active", cartes: 1, tampons: 1 }))).toBe(true);
  });
});

describe("bonne nouvelle", () => {
  const now = new Date("2026-12-23T12:00:00Z"), il = (j: number) => new Date(now.getTime() - j * 86_400_000).toISOString();
  const a = (jalons: Accueil["jalons"], clients = 12): Accueil => ({ clients, clients_7j: 0, clients_7j_avant: 0, passages: 0, passages_7j: 0, passages_7j_avant: 0, revenus: 0, cadeaux_remis: 0, cadeaux_remis_7j: 0, cadeaux_attente: 0, kit_at: null, jalons, serie: [] });
  const rien = { clients: {}, premier_retour: null, premier_cadeau: null };
  it("fête le fait le plus récent, avec les vrais chiffres", () => {
    expect(bonneNouvelle(a({ ...rien, clients: { "1": il(5), "10": il(1) } }), now)?.titre).toBe("Votre dixième client vient de rejoindre votre programme !");
    expect(bonneNouvelle(a({ ...rien, clients: { "10": il(1) } }), now)?.texte).toContain("12 clients");
    expect(bonneNouvelle(a({ ...rien, clients: { "10": il(4) } }), now)?.titre).toContain("a rejoint");
    expect(bonneNouvelle(a({ ...rien, premier_cadeau: il(0.5), clients: { "10": il(3) } }), now)?.titre).toContain("première récompense");
  });
  it("se tait sans événement récent ou sans données", () => {
    expect(bonneNouvelle(null, now)).toBeNull();
    expect(bonneNouvelle(a(rien), now)).toBeNull();
    expect(bonneNouvelle(a({ ...rien, clients: { "10": il(9) } }), now)).toBeNull();
  });
});
