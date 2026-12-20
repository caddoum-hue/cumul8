import { readFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { StampIcon } from "@/components/StampIcon";
import { png } from "@/lib/carte/visuels";
import { loadImage } from "@/lib/carte/images";
import { textOn } from "@/lib/couleur";
import { SITE_URL } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";

// Visuel du kit de diffusion, pour les réseaux du commerce : nom, phrase du programme, QR public et lien.
// ?format=story → 1080 × 1920 (haut ~250 px et bas ~340 px laissés libres pour l'interface d'Instagram) ;
// ?format=post (par défaut) → 1080 × 1080.
export const dynamic = "force-dynamic";

const fichiers = new Map<string, string>();
async function asset(nom: string) {
  if (!fichiers.has(nom)) fichiers.set(nom, `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public/marque", nom))).toString("base64")}`);
  return fichiers.get(nom)!;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!UUID.test(id)) return new Response("Introuvable", { status: 404, headers });
  const { sb, user } = await currentUser();
  if (!user) return new Response("Connexion requise", { status: 401, headers });
  // RLS : seuls le propriétaire et l'équipe du commerce le voient.
  const { data: est } = await sb.from("establishments").select("*").eq("id", id).maybeSingle();
  const { data: program } = await sb.from("programs").select("*").eq("establishment_id", id).eq("is_current", true).maybeSingle();
  if (!est || !program) return new Response("Introuvable", { status: 404, headers });

  const story = new URL(req.url).searchParams.get("format") === "story";
  const W = 1080, H = story ? 1920 : 1080;
  const url = `${SITE_URL}/e/${est.slug}`;
  const shortUrl = url.replace(/^https?:\/\//, "");
  const qr = await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 0, width: 640, color: { dark: "#0B1840", light: "#FFFFFF" } });
  const logo = est.logo_v ? await loadImage(est.id, "logo", est.logo_v).catch(() => null) : null;
  const bg: string = est.brand_color;
  const fg = textOn(bg) === "#fff" ? "#FFFFFF" : "#1C1512";
  const phrase: string = est.poster_phrase || `Un tampon par ${program.eligible_purchase}. Après ${program.threshold}, ${program.reward_label}.`;
  const name: string = est.name;
  const nameSize = name.length > 26 ? (story ? 70 : 58) : name.length > 14 ? (story ? 90 : 74) : (story ? 112 : 92);
  const qrSize = story ? 600 : 380;

  const img = await png(
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: W, height: H, background: bg, color: fg, textAlign: "center",
      padding: story ? "250px 90px 340px" : "70px 90px 56px",
      backgroundImage: "radial-gradient(110% 70% at 100% 0%, rgba(255,255,255,0.22), rgba(255,255,255,0) 60%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {logo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={logo.dataUrl} height={story ? 110 : 86} style={{ maxWidth: 300, objectFit: "contain", borderRadius: 16 }} alt="" />
          : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: story ? 96 : 80, height: story ? 96 : 80, borderRadius: 24, background: "rgba(255,255,255,0.16)" }}>
              <StampIcon kind={est.stamp_icon || est.sector || "autre"} size={story ? 56 : 46} color={fg} /></div>}
      </div>
      <div style={{ display: "flex", fontSize: story ? 30 : 26, fontWeight: 700, letterSpacing: 5, opacity: 0.85, marginTop: story ? 40 : 26 }}>CARTE DE FIDÉLITÉ</div>
      <div style={{ display: "flex", fontSize: nameSize, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2, marginTop: 10 }}>{name}</div>
      <div style={{ display: "flex", fontSize: story ? 42 : 34, fontWeight: 600, lineHeight: 1.25, marginTop: story ? 28 : 18, maxWidth: 880 }}>{phrase}</div>
      <div style={{ display: "flex", padding: story ? 36 : 28, background: "#FFFFFF", borderRadius: 40, marginTop: story ? 70 : 38, boxShadow: "0 30px 60px rgba(0,0,0,0.25)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} width={qrSize} height={qrSize} alt="" />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: story ? 40 : 24 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={await asset("mascotte-salut.png")} height={story ? 90 : 64} alt="" />
        <div style={{ display: "flex", fontSize: story ? 46 : 38, fontWeight: 800 }}>Scannez, c’est votre carte.</div>
      </div>
      <div style={{ display: "flex", fontSize: story ? 30 : 26, opacity: 0.85, marginTop: story ? 18 : 10 }}>{shortUrl}</div>
      <div style={{ display: "flex", marginTop: "auto", fontSize: story ? 26 : 22, opacity: 0.75 }}>Sans application · Sans mot de passe</div>
    </div>, W, H);
  return new Response(new Uint8Array(img), { headers: { ...headers, "Content-Type": "image/png" } });
}
