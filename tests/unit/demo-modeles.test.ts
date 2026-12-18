import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { STAMP_ICONS } from "@/components/StampIcon";
import { DEMO_MODELES, demoDesign, modele } from "@/lib/demo/modeles";

const migration = readFileSync(path.join(__dirname, "../../supabase/migrations/20261216150000_sales_demos.sql"), "utf8");

describe("Modèles de démonstration", () => {
  it("couvrent les métiers prospectés et respectent les contraintes de la base", () => {
    const ids = DEMO_MODELES.map((m) => m.id);
    for (const id of ["snack", "pizzeria", "barbier", "coffee", "boulangerie", "onglerie", "lavage", "bubbletea"]) expect(ids).toContain(id);
    const icons = STAMP_ICONS.map((i) => i.id);
    for (const m of DEMO_MODELES) {
      expect(migration).toContain(`'${m.id}'`);
      expect(icons).toContain(m.icon);
      expect(m.seuil).toBeGreaterThanOrEqual(3);
      expect(m.seuil).toBeLessThanOrEqual(20);
      for (const c of [m.bg, m.text, m.stamp]) expect(c).toMatch(/^#[0-9A-F]{6}$/);
    }
    expect(modele("inconnu").id).toBe("autre");
  });

  it("l'apparence de la démo passe par le même moteur que les vraies cartes", () => {
    const d = demoDesign({ token: "x", business_name: "Test", template: "coffee", city: null, brand_color: "#3B2418", text_color: null,
      stamp_color: null, stamp_icon: "cafe", show_name: true, eligible_purchase: "café", threshold: 10, reward_label: "un café", conditions: null, logo_base64: "iVBORw0KGgoAAA" });
    expect(d).toMatchObject({ bg: "#3B2418", text: "#FFFFFF", icon: "cafe", logoUrl: "data:image/png;base64,iVBORw0KGgoAAA" });
  });
});
