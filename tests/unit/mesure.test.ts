import { describe, expect, it } from "vitest";
import { canalDepuis, nettoyerCode } from "@/lib/mesure";

const c = (q: string, ref = "") => canalDepuis(new URLSearchParams(q), ref, "getcumul8.com");

describe("canalDepuis", () => {
  it("lit les UTM déjà utilisés sur les réseaux", () => {
    expect(c("utm_source=tiktok").canal).toBe("tiktok");
    expect(c("utm_source=instagram&utm_medium=organic&utm_campaign=bio")).toEqual({ canal: "instagram", code: null, campagne: "bio" });
    expect(c("utm_source=instagram&utm_medium=story&utm_campaign=j12").canal).toBe("instagram");
    expect(c("utm_source=instagram&utm_medium=dm").canal).toBe("instagram_dm");
  });
  it("reconnaît email, terrain, commercial et partenaire avec leur code", () => {
    expect(c("utm_source=email&utm_medium=cold-email&utm_campaign=barber").canal).toBe("email");
    expect(c("utm_source=terrain&utm_medium=flyer").canal).toBe("terrain");
    expect(c("utm_source=commercial&utm_medium=referral&ref=jean-01")).toEqual({ canal: "commercial", code: "JEAN-01", campagne: null });
    expect(c("utm_source=partenaire&utm_content=COMPTA31").code).toBe("COMPTA31");
    expect(c("utm_source=tiktok&ref=JEAN").code).toBeNull();
    expect(c("utm_source=inconnu").canal).toBe("autre");
  });
  it("sans UTM, ne garde que la catégorie du site d'origine", () => {
    expect(c("", "https://www.google.fr/").canal).toBe("seo");
    expect(c("", "https://duckduckgo.com/").canal).toBe("seo");
    expect(c("", "https://l.instagram.com/?u=x").canal).toBe("instagram");
    expect(c("", "https://www.tiktok.com/@getcumul8").canal).toBe("tiktok");
    expect(c("", "https://exemple.fr/article").canal).toBe("autre_site");
    expect(c("", "https://getcumul8.com/cgv").canal).toBe("direct");
    expect(c("", "").canal).toBe("direct");
    expect(c("", "pas une url").canal).toBe("direct");
  });
  it("refuse les codes invalides", () => {
    expect(nettoyerCode("<script>")).toBeNull();
    expect(nettoyerCode("a")).toBeNull();
    expect(nettoyerCode(" kader ")).toBe("KADER");
  });
});
