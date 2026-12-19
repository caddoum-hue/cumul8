import { readFile } from "node:fs/promises";
import path from "node:path";
import { StampIcon } from "@/components/StampIcon";
import { png, stripElement } from "@/lib/carte/visuels";
import { loadDemo } from "@/lib/demo/load";
import { demoDesign, MENTION_FICTIVE } from "@/lib/demo/modeles";

// Visuel PNG de la carte de démo, à envoyer au prospect :
// 1080 × 1350 (publication, message, email) par défaut ; 1080 × 1920 avec ?format=story (story Instagram, statut WhatsApp).
// En story, le haut et le bas (~250 et ~340 px) restent libres : l'interface d'Instagram les recouvre.
export const dynamic = "force-dynamic";

let logoCumul8: string | null = null;
async function cumul8Logo() {
  if (!logoCumul8) logoCumul8 = `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public/marque/logo-clair.png"))).toString("base64")}`;
  return logoCumul8;
}

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const d = await loadDemo(token);
  if (!d) return new Response("Démo indisponible", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  const design = demoDesign(d);
  const t = d.threshold;
  const count = Math.max(1, t - 2);
  const story = new URL(req.url).searchParams.get("format") === "story";
  const W = 1080, H = story ? 1920 : 1350, CW = 880;
  const left = t - count;
  const nameSize = d.business_name.length > 24 ? 64 : d.business_name.length > 14 ? 80 : 96;
  const img = await png(
    <div style={{ display: "flex", flexDirection: "column", width: W, height: H, background: "#0B1840", color: "#fff", padding: story ? "250px 100px 340px" : "64px 100px 56px",
      backgroundImage: "radial-gradient(90% 60% at 80% 0%, rgba(3,75,219,0.75), rgba(11,24,64,0) 70%)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", background: "#FF6542", color: "#fff", borderRadius: 999, padding: "10px 24px", fontSize: 24, fontWeight: 700, letterSpacing: 2 }}>APERÇU · DÉMO FICTIVE</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={await cumul8Logo()} height={52} alt="" />
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 90 : 56 }}>
        <div style={{ display: "flex", fontSize: 40, opacity: 0.8 }}>La carte de fidélité de</div>
        <div style={{ display: "flex", fontSize: nameSize, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, marginTop: 6 }}>{d.business_name}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", width: CW, marginTop: story ? 90 : 54, borderRadius: 36, overflow: "hidden", background: design.bg, color: design.text,
        boxShadow: "0 40px 80px rgba(0,0,0,0.45)" }}>
        <div style={{ display: "flex", alignItems: "center", padding: "30px 36px", gap: 22 }}>
          {design.logoUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={design.logoUrl} height={76} style={{ maxWidth: 260, objectFit: "contain" }} alt="" />
            : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 72, height: 72, borderRadius: 18, background: "rgba(255,255,255,0.14)" }}>
                <StampIcon kind={design.icon} size={42} color={design.text} /></div>}
          <div style={{ display: "flex", flex: 1, fontSize: 38, fontWeight: 600 }}>{!design.logoUrl || design.showName ? d.business_name : ""}</div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 20, fontWeight: 700, letterSpacing: 2, opacity: 0.85 }}>TAMPONS</div>
            <div style={{ display: "flex", fontSize: 40 }}>{count} / {t}</div>
          </div>
        </div>
        {stripElement({ design, count, threshold: t }, CW, Math.round(CW / (375 / 144)))}
        <div style={{ display: "flex", justifyContent: "space-between", padding: "28px 36px 34px", gap: 30 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 20, fontWeight: 700, letterSpacing: 2, opacity: 0.85 }}>AVANT LE CADEAU</div>
            <div style={{ display: "flex", fontSize: 36 }}>{left === 1 ? "1 tampon" : `${left} tampons`}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", maxWidth: 480 }}>
            <div style={{ display: "flex", fontSize: 20, fontWeight: 700, letterSpacing: 2, opacity: 0.85 }}>RÉCOMPENSE</div>
            <div style={{ display: "flex", fontSize: 36, textAlign: "right" }}>{d.reward_label}</div>
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 600 }}>Un tampon par {d.eligible_purchase}. Après {t}, {d.reward_label}.</div>
        <div style={{ display: "flex", fontSize: 26, opacity: 0.75, marginTop: 10 }}>Dans le téléphone de vos clients, sans appli à télécharger.</div>
        <div style={{ display: "flex", fontSize: 20, opacity: 0.6, marginTop: 26 }}>{MENTION_FICTIVE}</div>
      </div>
    </div>, W, H);
  return new Response(new Uint8Array(img), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
