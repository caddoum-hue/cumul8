import { textOn } from "@/lib/couleur";

// Apparence d'une carte, identique sur la carte web, l'aperçu de l'éditeur, Apple Wallet et Google Wallet.

export type DesignInput = {
  id: string;
  sector: string;
  brand_color: string;
  stamp_icon?: string | null;
  stamp_color?: string | null;
  text_color?: string | null;
  show_name?: boolean;
  logo_v?: number | null;
  banner_v?: number | null;
};

export type Design = {
  bg: string;
  text: string;
  /** Tampon rempli : fond et pictogramme. */
  stampFill: string;
  stampInk: string;
  icon: string;
  showName: boolean;
  logoUrl: string | null;
  bannerUrl: string | null;
};

/** Mélange deux couleurs hexadécimales (t = part de b). */
export function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

const full = (hex: string) => (textOn(hex) === "#fff" ? "#FFFFFF" : "#1C1512");

export function imageUrl(estId: string, kind: "logo" | "banniere", v: number | null | undefined, base = "") {
  return v ? `${base}/api/carte/${estId}/image/${kind}?v=${v}` : null;
}

export function resolveDesign(e: DesignInput, base = ""): Design {
  const bg = e.brand_color;
  const text = e.text_color || full(bg);
  const stampFill = e.stamp_color || text;
  return {
    bg, text, stampFill, stampInk: e.stamp_color ? full(e.stamp_color) : bg,
    icon: e.stamp_icon || e.sector || "autre",
    showName: e.show_name ?? true,
    logoUrl: imageUrl(e.id, "logo", e.logo_v, base),
    bannerUrl: imageUrl(e.id, "banniere", e.banner_v, base),
  };
}

/**
 * Disposition des tampons dans un rectangle W×H : nombre de lignes qui donne les plus gros ronds.
 * Renvoie le diamètre, l'espacement et le nombre de colonnes.
 */
export function stampLayout(n: number, W: number, H: number, maxRows = 5) {
  let best = { rows: 1, cols: n, d: 0, gap: 0 };
  for (let rows = 1; rows <= Math.min(maxRows, n); rows++) {
    const cols = Math.ceil(n / rows);
    // gap = 22 % du diamètre
    const d = Math.min(W / (cols + (cols - 1) * 0.22), H / (rows + (rows - 1) * 0.22));
    if (d > best.d + 0.5) best = { rows, cols, d, gap: d * 0.22 };
  }
  return best;
}
