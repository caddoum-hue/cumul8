import { describe, it, expect } from "vitest";
import { bandeauEssai, premierPrelevement, type SituationEssai } from "@/lib/essai";

const now = new Date("2026-12-23T12:00:00Z");
const dans = (j: number) => new Date(now.getTime() + j * 86_400_000);
const s = (x: Partial<SituationEssai> = {}): SituationEssai => ({ statut: "active", abonnement: "none", finEssai: dans(28), clients: 0, revenus: 0, joursConserves: false, ...x });
const phase = (x: Partial<SituationEssai>) => bandeauEssai(s(x), now)?.phase;

describe("bandeau d'essai", () => {
  it("suit l'avancement et l'usage réel", () => {
    expect(phase({})).toBe("debut");
    expect(phase({ finEssai: dans(15) })).toBe("milieu");
    expect(phase({ finEssai: dans(15), clients: 37 })).toBe("valeur");
    expect(phase({ finEssai: dans(7), clients: 37 })).toBe("j7");
    expect(phase({ finEssai: dans(2) })).toBe("j2");
    expect(phase({ finEssai: dans(-1) })).toBe("termine");
    expect(phase({ finEssai: dans(-1), abonnement: "canceled" })).toBe("resilie");
    expect(phase({ abonnement: "past_due" })).toBe("impaye");
  });
  it("disparaît dès l'abonnement confirmé ou programmé, et avant l'activation", () => {
    expect(bandeauEssai(s({ abonnement: "active" }), now)).toBeNull();
    expect(bandeauEssai(s({ statut: "draft", finEssai: null }), now)).toBeNull();
    expect(bandeauEssai(s({ statut: "disabled" }), now)).toBeNull();
  });
  it("cite les vrais nombres et ne parle jamais de suppression", () => {
    expect(bandeauEssai(s({ finEssai: dans(15), clients: 37 }), now)!.titre).toBe("37 clients ont déjà votre carte");
    expect(bandeauEssai(s({ finEssai: dans(15), clients: 37, revenus: 8 }), now)!.titre).toBe("8 clients sont déjà revenus vous voir");
    expect(bandeauEssai(s({ finEssai: dans(7), clients: 1 }), now)!.texte).toContain("1 client a déjà");
    const t = bandeauEssai(s({ finEssai: dans(-3), clients: 24 }), now)!;
    expect(t.texte).toContain("conservés"); expect(t.texte).not.toMatch(/supprim|effac|perd/i);
  });
  it("compte les jours à l'heure de Paris, comme les emails", () => {
    expect(bandeauEssai(s({ finEssai: new Date("2026-12-23T22:30:00Z") }), now)!.titre).toBe("Votre essai se termine aujourd’hui à 23 h 30");
    expect(bandeauEssai(s({ finEssai: new Date("2026-12-23T23:30:00Z") }), now)!.titre).toBe("Votre essai se termine demain");
  });
  it("n'annonce les jours conservés que si la règle est active", () => {
    expect(bandeauEssai(s({ finEssai: dans(15) }), now)!.texte).not.toContain("prélèvement");
    expect(bandeauEssai(s({ finEssai: dans(15), joursConserves: true }), now)!.texte).toContain("premier prélèvement à la fin de l’essai");
  });
});

describe("premier prélèvement", () => {
  it("immédiat avec la règle actuelle, ou une fois l'essai fini", () => {
    expect(premierPrelevement(dans(12), false, now)).toBeNull();
    expect(premierPrelevement(dans(-1), true, now)).toBeNull();
    expect(premierPrelevement(null, true, now)).toBeNull();
  });
  it("à la fin de l'essai avec la règle proposée, jamais avant 48 h (minimum Stripe)", () => {
    expect(premierPrelevement(dans(12), true, now)).toEqual(dans(12));
    const p = premierPrelevement(dans(0.5), true, now)!;
    expect(p.getTime() - now.getTime()).toBeGreaterThan(48 * 3_600_000);
  });
});
