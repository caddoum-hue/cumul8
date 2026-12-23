import { describe, it, expect } from "vitest";
import { demarrageTermine, etapesDemarrage, type EtatDemarrage } from "@/lib/demarrage";

const etat = (x: Partial<EtatDemarrage> = {}): EtatDemarrage => ({ status: "draft", designVersion: 1, cartes: 0, tampons: 0, ...x });
const faites = (e: EtatDemarrage | null) => etapesDemarrage("abc", e).filter((x) => x.faite).map((x) => x.cle);
const ouvertes = (e: EtatDemarrage | null) => etapesDemarrage("abc", e).filter((x) => x.disponible && !x.faite).map((x) => x.cle);

describe("étapes de démarrage", () => {
  it("se cochent toutes seules dans l'ordre d'usage", () => {
    expect(faites(null)).toEqual([]);
    expect(ouvertes(null)).toEqual(["etablissement"]);
    expect(faites(etat())).toEqual(["etablissement"]);
    // La personnalisation n'est pas obligatoire : l'activation reste possible sans elle.
    expect(ouvertes(etat())).toEqual(["carte", "activation"]);
    expect(faites(etat({ designVersion: 2 }))).toEqual(["etablissement", "carte"]);
    expect(ouvertes(etat({ status: "active", designVersion: 2 }))).toEqual(["affiche", "tampon"]);
    expect(faites(etat({ status: "active", designVersion: 2, cartes: 1 }))).toEqual(["etablissement", "carte", "activation", "affiche"]);
  });

  it("s'arrêtent au premier tampon", () => {
    expect(demarrageTermine(etat({ status: "active", cartes: 3 }))).toBe(false);
    expect(demarrageTermine(etat({ status: "active", cartes: 1, tampons: 1 }))).toBe(true);
  });
});
