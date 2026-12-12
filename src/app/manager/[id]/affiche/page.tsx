import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { qrSvg } from "@/lib/qr";
import { SITE_URL } from "@/lib/env";
import { PrintButton } from "./PrintButton";

// Affiche A5 portrait imprimable : QR public (création de carte uniquement, jamais de tampon).
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion");
  const { data: est } = await sb.from("establishments").select("*").eq("id", id).maybeSingle();
  const { data: program } = await sb.from("programs").select("*").eq("establishment_id", id).eq("is_current", true).maybeSingle();
  if (!est || !program) notFound();
  const url = `${SITE_URL}/e/${est.slug}`;
  const svg = await qrSvg(url, 0);
  const shortUrl = url.replace(/^https?:\/\//, "");
  const phrase = est.poster_phrase || `Un tampon par ${program.eligible_purchase}. Après ${program.threshold}, ${program.reward_label}.`;
  return (
    <>
      <style>{`
        @page { size: A5 portrait; margin: 0; }
        .a5 { width: 148mm; height: 210mm; margin: 0 auto; background: #fff; color: ${est.brand_color};
              padding: 12mm; display: flex; flex-direction: column; align-items: center; justify-content: space-between;
              text-align: center; border: 1px dashed #ccc; overflow: hidden; }
        .a5 h1 { font-size: 22pt; margin: 0; color: ${est.brand_color}; }
        .a5 .phrase { font-size: 15pt; font-weight: 700; color: #0B1B3F; margin: 0; }
        .a5 .qrbox { width: 78mm; height: 78mm; padding: 4mm; border: 3px solid ${est.brand_color}; border-radius: 6mm; background: #fff; }
        .a5 .qrbox svg { width: 100%; height: 100%; }
        .a5 .steps { font-size: 11pt; color: #0B1B3F; margin: 0; }
        .a5 .url { font-family: ui-monospace, monospace; font-size: 10pt; color: #0B1B3F; word-break: break-all; }
        @media print { .a5 { border: 0; } header, .no-print { display: none !important; } main { padding: 0 !important; } }
      `}</style>
      <div className="no-print row" style={{ justifyContent: "center", margin: "12px 0" }}>
        <PrintButton />
        <span className="small muted">Format A5 portrait, sans mise à l’échelle (100 %).</span>
      </div>
      <div className="a5" data-testid="poster">
        <div>
          <p style={{ margin: 0, fontSize: "11pt", color: "#4B5563" }}>Carte de fidélité</p>
          <h1>{est.name}</h1>
        </div>
        <p className="phrase">{phrase}</p>
        <div className="qrbox" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="steps">1. Scannez avec l’appareil photo · 2. Gardez la carte sur votre téléphone · 3. Montrez-la à chaque achat</p>
        <p className="url">{shortUrl}</p>
        <p style={{ margin: 0, fontSize: "9pt", color: "#4B5563" }}>Sans application · Sans mot de passe · Cumul8</p>
      </div>
    </>
  );
}
