import { describe, expect, it } from "vitest";
import { resolveDesign, stampLayout } from "@/lib/carte/design";
import { renderStrip } from "@/lib/carte/visuels";

const base = { id: "00000000-0000-0000-0000-000000000001", sector: "cafe", brand_color: "#3B2418" };
const size = (png: Buffer) => ({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) });

describe("apparence de la carte", () => {
  it("texte et tampons automatiques lisibles sur le fond", () => {
    const d = resolveDesign(base);
    expect(d).toMatchObject({ bg: "#3B2418", text: "#FFFFFF", stampFill: "#FFFFFF", stampInk: "#3B2418", icon: "cafe", logoUrl: null });
    const clair = resolveDesign({ ...base, brand_color: "#F6EFE3" });
    expect(clair.text).toBe("#1C1512");
  });

  it("choix du gérant : couleurs, pictogramme, images versionnées", () => {
    const d = resolveDesign({ ...base, text_color: "#F6E9DA", stamp_color: "#E8B07A", stamp_icon: "coeur", logo_v: 12, banner_v: 34 });
    expect(d).toMatchObject({ text: "#F6E9DA", stampFill: "#E8B07A", stampInk: "#1C1512", icon: "coeur" });
    expect(d.logoUrl).toBe(`/api/carte/${base.id}/image/logo?v=12`);
    expect(d.bannerUrl).toBe(`/api/carte/${base.id}/image/banniere?v=34`);
  });

  it("les tampons tiennent dans le bandeau, quel que soit leur nombre", () => {
    for (const n of [2, 5, 8, 10, 12, 20, 50]) {
      const { cols, rows, d, gap } = stampLayout(n, 990, 337);
      expect(cols * rows).toBeGreaterThanOrEqual(n);
      expect(cols * d + (cols - 1) * gap).toBeLessThanOrEqual(990.5);
      expect(rows * d + (rows - 1) * gap).toBeLessThanOrEqual(337.5);
      expect(d).toBeGreaterThan(20);
    }
  });

  it("dessine le bandeau des tampons en PNG à la taille Apple", async () => {
    const png = await renderStrip({ design: resolveDesign(base), count: 3, threshold: 8 }, 1125, 432);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(size(png)).toEqual({ w: 1125, h: 432 });
  });
});
