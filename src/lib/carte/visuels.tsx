import { ImageResponse } from "next/og";
import { StampIcon } from "@/components/StampIcon";
import { mix, stampLayout, type Design } from "./design";

// Images des cartes Wallet, dessinées côté serveur (PNG) :
// - le bandeau des tampons (Apple « strip », Google « heroImage ») ;
// - l'icône carrée (notifications Apple) et le logo rond de Google, à partir du logo du commerce.

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export type StripInput = { design: Design; count: number; threshold: number; banner?: string | null };

function Stamps({ design, count, threshold, W, H }: { design: Design; count: number; threshold: number; W: number; H: number }) {
  const { cols, d, gap } = stampLayout(threshold, W, H);
  const rows: number[][] = [];
  for (let i = 0; i < threshold; i += cols) rows.push(Array.from({ length: Math.min(cols, threshold - i) }, (_, k) => i + k));
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap }}>
      {rows.map((r, ri) => (
        <div key={ri} style={{ display: "flex", gap }}>
          {r.map((i) => {
            const on = i < count;
            const last = i === threshold - 1;
            return (
              <div key={i} style={{
                display: "flex", alignItems: "center", justifyContent: "center", width: d, height: d, borderRadius: d,
                background: on ? design.stampFill : rgba(design.text, 0.08),
                border: on ? `${Math.max(2, d * 0.04)}px solid ${design.stampFill}` : `${Math.max(2, d * 0.035)}px solid ${rgba(design.text, last ? 0.75 : 0.38)}`,
                boxShadow: on ? `0 ${d * 0.06}px ${d * 0.14}px rgba(0,0,0,0.28)` : "none",
              }}>
                <StampIcon kind={last && !on ? "cadeau" : design.icon} size={d * 0.56} strokeWidth={1.9}
                  color={on ? design.stampInk : rgba(design.text, last ? 0.85 : 0.45)} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Bandeau des tampons. Avec une photo : la photo en fond, les tampons sur une bande en bas. */
export function stripElement({ design, count, threshold, banner }: StripInput, W: number, H: number) {
  if (banner) {
    const bandH = H * (threshold > 12 ? 0.6 : 0.42);
    return (
      <div style={{ display: "flex", width: W, height: H, position: "relative", background: design.bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={banner} width={W} height={H} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, objectFit: "cover" }} alt="" />
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, display: "flex",
          background: `linear-gradient(180deg, rgba(0,0,0,0) 30%, ${rgba(design.bg, 0.92)} 100%)` }} />
        <div style={{ position: "absolute", left: 0, bottom: 0, width: W, height: bandH, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Stamps design={design} count={count} threshold={threshold} W={W * 0.9} H={bandH * 0.78} />
        </div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", width: W, height: H, alignItems: "center", justifyContent: "center",
      background: `linear-gradient(180deg, ${mix(design.bg, "#FFFFFF", 0.06)}, ${mix(design.bg, "#000000", 0.12)})` }}>
      <Stamps design={design} count={count} threshold={threshold} W={W * 0.88} H={H * 0.78} />
    </div>
  );
}

export async function png(el: React.ReactElement, width: number, height: number) {
  const r = new ImageResponse(el, { width, height });
  return Buffer.from(await r.arrayBuffer());
}

export const renderStrip = (s: StripInput, W: number, H: number) => png(stripElement(s, W, H), W, H);

/** Logo posé au centre d'un carré (icône Apple) ou d'un rond (Google), sur la couleur de la carte ou blanc. */
export function logoTile(logo: string, bg: string, size: number, round: boolean) {
  const pad = size * (round ? 0.2 : 0.12);
  return png(
    <div style={{ display: "flex", width: size, height: size, alignItems: "center", justifyContent: "center", background: bg, borderRadius: round ? size : 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} style={{ maxWidth: size - 2 * pad, maxHeight: size - 2 * pad, objectFit: "contain" }} alt="" />
    </div>, size, size);
}

/** Logo du haut de la carte Apple (480 × 150 max) : le logo tel quel, contenu dans la zone. */
export function logoBar(logo: string, w: number, h: number) {
  const W = 480, H = 150;
  const s = Math.min(W / w, H / h);
  const rw = Math.max(1, Math.round(w * s)), rh = Math.max(1, Math.round(h * s));
  return png(
    <div style={{ display: "flex", width: rw, height: rh }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} width={rw} height={rh} alt="" />
    </div>, rw, rh);
}
