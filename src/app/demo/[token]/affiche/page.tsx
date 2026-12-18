import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { qrSvg } from "@/lib/qr";
import { SITE_URL } from "@/lib/env";
import { textOn } from "@/lib/couleur";
import { loadDemo } from "@/lib/demo/load";
import { PrintButton } from "@/app/manager/[id]/affiche/PrintButton";

// Affiche A5 de démonstration : même mise en page que l'affiche réelle du gérant, marquée « EXEMPLE ».
// Le QR mène à la démo (jamais à une vraie création de carte).
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Affiche A5 de démonstration", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const d = await loadDemo(token);
  if (!d) notFound();
  const url = `${SITE_URL}/demo/${d.token}`;
  const svg = await qrSvg(url, 0);
  const phrase = `Un tampon par ${d.eligible_purchase}. Après ${d.threshold}, ${d.reward_label}.`;
  const fg = d.text_color ?? textOn(d.brand_color);
  return (
    <main style={{ padding: "0 12px" }}>
      <style>{`
        @page { size: A5 portrait; margin: 0; }
        .a5 { position: relative; width: 148mm; height: 210mm; margin: 0 auto 24px; background: #F6F8FD; color: #0B1840; display: flex; flex-direction: column;
              text-align: center; overflow: hidden; box-shadow: 0 24px 60px -24px rgba(11,24,64,.35); border-radius: 4px;
              -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: var(--f-texte); }
        .a5 .haut { background: ${d.brand_color}; color: ${fg}; padding: 11mm 10mm 22mm; position: relative;
              background-image: radial-gradient(120% 120% at 100% 0%, rgba(255,255,255,.2), transparent 55%); }
        .a5 .sur { margin: 0 0 2mm; font-size: 8.5pt; letter-spacing: .18em; text-transform: uppercase; font-weight: 700; opacity: .8; }
        .a5 .logo-c { max-height: 16mm; max-width: 60mm; object-fit: contain; display: block; margin: 0 auto 3mm; }
        .a5 h1 { font-family: var(--f-titre); font-size: 26pt; line-height: 1.02; letter-spacing: -0.03em; margin: 0; color: inherit; font-weight: 800; }
        .a5 .phrase { font-family: var(--f-titre); font-size: 14pt; font-weight: 600; margin: 4mm auto 0; max-width: 112mm; line-height: 1.25; letter-spacing: -0.01em; }
        .a5 .milieu { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; align-items: center; padding: 0 10mm; }
        .a5 .qrbox { width: 70mm; height: 70mm; padding: 5mm; margin-top: -15mm; background: #fff; border-radius: 7mm;
              box-shadow: 0 2mm 6mm rgba(11,24,64,.12); border: 0.4mm solid #E1E7F3; }
        .a5 .qrbox svg { width: 100%; height: 100%; display: block; }
        .a5 .cta-ligne { display: flex; align-items: center; gap: 2mm; margin-top: 3mm; }
        .a5 .masc { width: 17mm; height: auto; }
        .a5 .cta { margin: 0; font-family: var(--f-titre); font-size: 15pt; font-weight: 800; letter-spacing: -0.02em; }
        .a5 .steps { list-style: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; padding: 0; margin: 5mm 0 0; width: 100%; }
        .a5 .steps li { background: #fff; border: 0.3mm solid #E1E7F3; border-radius: 4mm; padding: 3mm 2mm; font-size: 8.5pt; line-height: 1.3; }
        .a5 .steps b { display: grid; place-items: center; width: 6mm; height: 6mm; margin: 0 auto 1.5mm; border-radius: 50%; background: #034BDB; color: #fff; font-size: 8pt; }
        .a5 .bas { display: flex; justify-content: space-between; align-items: center; gap: 4mm; padding: 4mm 10mm 6mm; font-size: 7.5pt; color: #5B6787; text-align: left; }
        .a5 .filigrane { position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; pointer-events: none; }
        .a5 .filigrane span { transform: rotate(-30deg); font-family: var(--f-titre); font-weight: 800; font-size: 44pt; letter-spacing: .12em;
              color: rgba(255,101,66,.22); border: 1.5mm solid rgba(255,101,66,.22); padding: 2mm 8mm; border-radius: 6mm; white-space: nowrap; }
        .a5 .bandeau-demo { background: #FF6542; color: #fff; font-size: 8pt; font-weight: 700; letter-spacing: .1em; padding: 1.6mm; }
        @media screen and (max-width: 600px) { .a5 { zoom: .6; } }
        @media screen and (max-width: 340px) { .a5 { zoom: .52; } }
        @media print { .a5 { box-shadow: none; border-radius: 0; margin: 0; } .no-print { display: none !important; } main { padding: 0 !important; } }
      `}</style>
      <div className="no-print row" style={{ justifyContent: "center", margin: "16px 0" }}>
        <PrintButton />
        <span className="small muted">Affiche d’exemple pour la démo. L’affiche réelle se télécharge depuis l’espace gérant après l’inscription.</span>
      </div>
      <div className="a5" data-testid="demo-affiche">
        <div className="bandeau-demo">EXEMPLE DE DÉMONSTRATION · NE PAS AFFICHER EN BOUTIQUE</div>
        <div className="haut">
          <p className="sur">Carte de fidélité</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {d.logo_base64 && <img className="logo-c" src={`data:image/png;base64,${d.logo_base64}`} alt="" />}
          {(!d.logo_base64 || d.show_name) && <h1>{d.business_name}</h1>}
          <p className="phrase">{phrase}</p>
        </div>
        <div className="milieu">
          <div className="qrbox" dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="cta-ligne">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marque/mascotte-salut.png" alt="" className="masc" />
            <p className="cta">Scannez, c’est votre carte.</p>
          </div>
          <ol className="steps">
            <li><b>1</b>Scannez avec l’appareil photo</li>
            <li><b>2</b>Gardez la carte sur votre téléphone</li>
            <li><b>3</b>Montrez-la à chaque achat</li>
          </ol>
        </div>
        <div className="bas">
          <span>Démonstration fictive : ce QR ouvre la démo, aucune carte réelle n’est créée.</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marque/logo-sombre.png" alt="Cumul8" style={{ height: "6mm", width: "auto" }} />
        </div>
        <div className="filigrane" aria-hidden="true"><span>EXEMPLE</span></div>
      </div>
    </main>
  );
}
