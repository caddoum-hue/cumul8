import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { qrSvg } from "@/lib/qr";
import { SITE_URL } from "@/lib/env";
import { MarquerKit, PrintButton } from "./PrintButton";
import { Ico } from "@/components/espace/Ico";
import { Entete } from "@/components/espace/ui";
import { textOn } from "@/lib/couleur";

// Kit de diffusion : affiche imprimable (A4, A5, A6, chevalet de comptoir en papier) et visuels pour les réseaux.
// Le QR est public : il crée la carte du client, il ne donne jamais de tampon.
// Toutes les tailles sont calculées à partir de l'A5 (coefficient k), pour que l'impression reste exacte sans zoom.
const FORMATS = {
  a5: { label: "A5", page: "A5 portrait", k: 1, aide: "Le format conseillé : vitrine, mur près de la caisse." },
  a4: { label: "A4", page: "A4 portrait", k: Math.SQRT2, aide: "Pour la vitrine ou une porte, visible de loin." },
  a6: { label: "A6", page: "A6 portrait", k: Math.SQRT1_2, aide: "Petit format à poser près de la caisse ou à glisser dans un sac." },
  chevalet: { label: "Chevalet", page: "A4 landscape", k: 1, aide: "Une feuille A4 en paysage, pliée en deux au milieu : elle tient debout sur le comptoir, le même visuel des deux côtés." },
} as const;
type Format = keyof typeof FORMATS;

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ format?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const format: Format = sp.format && sp.format in FORMATS ? (sp.format as Format) : "a5";
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion");
  const { data: est } = await sb.from("establishments").select("*").eq("id", id).maybeSingle();
  const { data: program } = await sb.from("programs").select("*").eq("establishment_id", id).eq("is_current", true).maybeSingle();
  if (!est || !program) notFound();
  const url = `${SITE_URL}/e/${est.slug}`;
  const svg = await qrSvg(url, 0);
  const shortUrl = url.replace(/^https?:\/\//, "");
  const phrase = est.poster_phrase || `Un tampon par ${program.eligible_purchase}. Après ${program.threshold}, ${program.reward_label}.`;
  const fg = textOn(est.brand_color);
  const f = FORMATS[format];
  const k = f.k;
  const mm = (x: number) => `${(x * k).toFixed(2)}mm`;
  const pt = (x: number) => `${(x * k).toFixed(2)}pt`;

  const affiche = (cle: string) => (
    <div className="a5" data-testid="poster" key={cle}>
      <div className="haut">
        <p className="sur">Carte de fidélité</p>
        <h1>{est.name}</h1>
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
        <p className="url">{shortUrl}</p>
      </div>
      <div className="bas">
        <span>Sans application · Sans mot de passe</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marque/logo-sombre.png" alt="Cumul8" className="logo-c8" />
      </div>
    </div>
  );

  return (
    <>
      <style>{`
        @page { size: ${f.page}; margin: 0; }
        .feuille { display: flex; justify-content: center; margin: 0 auto 24px; }
        .feuille.chevalet { width: 297mm; height: 210mm; background: #fff; box-shadow: 0 24px 60px -24px rgba(11,24,64,.35); position: relative; }
        .feuille.chevalet::after { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; border-left: 0.3mm dashed #9AA6C3; }
        .feuille.chevalet .a5 { margin: 0; box-shadow: none; border-radius: 0; }
        .a5 { width: ${mm(148)}; height: ${mm(210)}; margin: 0 auto; background: #F6F8FD; color: #0B1840; display: flex; flex-direction: column;
              text-align: center; overflow: hidden; box-shadow: 0 24px 60px -24px rgba(11,24,64,.35); border-radius: 4px;
              -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: var(--f-texte); }
        .a5 .haut { background: ${est.brand_color}; color: ${fg}; padding: ${mm(11)} ${mm(10)} ${mm(22)}; position: relative;
              background-image: radial-gradient(120% 120% at 100% 0%, rgba(255,255,255,.2), transparent 55%); }
        .a5 .sur { margin: 0 0 ${mm(2)}; font-size: ${pt(8.5)}; letter-spacing: .18em; text-transform: uppercase; font-weight: 700; opacity: .8; }
        .a5 h1 { font-family: var(--f-titre); font-size: ${pt(26)}; line-height: 1.02; letter-spacing: -0.03em; margin: 0; color: inherit; font-weight: 800; }
        .a5 .phrase { font-family: var(--f-titre); font-size: ${pt(14)}; font-weight: 600; margin: ${mm(4)} auto 0; max-width: ${mm(112)}; line-height: 1.25; letter-spacing: -0.01em; }
        .a5 .milieu { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; align-items: center; padding: 0 ${mm(10)}; }
        .a5 .qrbox { width: ${mm(74)}; height: ${mm(74)}; padding: ${mm(5)}; margin-top: ${mm(-15)}; background: #fff; border-radius: ${mm(7)};
              box-shadow: 0 ${mm(2)} ${mm(6)} rgba(11,24,64,.12); border: ${mm(0.4)} solid #E1E7F3; box-sizing: border-box; }
        .a5 .qrbox svg { width: 100%; height: 100%; display: block; }
        .a5 .cta-ligne { display: flex; align-items: center; gap: ${mm(2)}; margin-top: ${mm(3)}; }
        .a5 .masc { width: ${mm(17)}; height: auto; }
        .a5 .cta { margin: 0; font-family: var(--f-titre); font-size: ${pt(15)}; font-weight: 800; letter-spacing: -0.02em; }
        .a5 .steps { list-style: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: ${mm(3)}; padding: 0; margin: ${mm(5)} 0 0; width: 100%; }
        .a5 .steps li { background: #fff; border: ${mm(0.3)} solid #E1E7F3; border-radius: ${mm(4)}; padding: ${mm(3)} ${mm(2)}; font-size: ${pt(8.5)}; line-height: 1.3; }
        .a5 .steps b { display: grid; place-items: center; width: ${mm(6)}; height: ${mm(6)}; margin: 0 auto ${mm(1.5)}; border-radius: 50%; background: #034BDB; color: #fff; font-size: ${pt(8)}; }
        .a5 .bas { display: flex; justify-content: space-between; align-items: center; padding: ${mm(5)} ${mm(10)} ${mm(7)}; font-size: ${pt(8)}; color: #5B6787; }
        .a5 .url { font-family: ui-monospace, monospace; font-size: ${pt(8.5)}; color: #0B1840; word-break: break-all; margin-top: ${mm(4)}; }
        .a5 .logo-c8 { height: ${mm(6)}; width: auto; }
        @media screen and (max-width: 900px) { .feuille.chevalet { zoom: .5; } .feuille.a4 { zoom: .6; } }
        @media screen and (max-width: 600px) { .feuille.a5 { zoom: .6; } .feuille.a4 { zoom: .42; } .feuille.a6 { zoom: .85; } .feuille.chevalet { zoom: .3; } }
        @media screen and (max-width: 340px) { .feuille.a5 { zoom: .52; } .feuille.a4 { zoom: .36; } .feuille.chevalet { zoom: .26; } }
        @media print { .a5, .feuille.chevalet { box-shadow: none; border-radius: 0; margin: 0; } .feuille { margin: 0; zoom: 1 !important; }
          .feuille.chevalet::after { border-left-color: #D5DBEA; } header, nav, .no-print { display: none !important; } main { padding: 0 !important; } }
      `}</style>
      <Entete titre="Affiches et QR code" sous="Le QR code crée la carte du client. Il ne donne jamais de tampon : vous pouvez l’afficher partout." />
      <div className="g-kit">
      <div className="no-print kit-diffusion card" data-testid="kit">
        {est.status === "draft" && <p className="alert info">Votre programme n’est pas encore activé : ce QR code ne marchera qu’après l’<Link href={`/manager/${id}`}>activation</Link>.</p>}
        <h2 className="kit-sous">À imprimer</h2>
        <div className="kit-formats" role="tablist" aria-label="Format à imprimer">
          {(Object.keys(FORMATS) as Format[]).map((cle) => (
            <Link key={cle} href={`/manager/${id}/affiche${cle === "a5" ? "" : `?format=${cle}`}`} role="tab" aria-selected={cle === format}
              className={`kit-format${cle === format ? " actif" : ""}`} data-testid={`kit-${cle}`}>{FORMATS[cle].label}</Link>
          ))}
        </div>
        <p className="small">{f.aide}</p>
        <div className="row" style={{ alignItems: "center" }}>
          <PrintButton estId={id} />
          <MarquerKit estId={id}><a className="btn secondaire" href={`/manager/${id}/affiche/qr.png`} download={`qr-${est.slug}.png`} data-testid="kit-qr"><Ico n="telecharger" size={18} />QR code seul</a></MarquerKit>
          <span className="small muted">Imprimez en {f.page.replace("landscape", "paysage")}, à 100 % (sans mise à l’échelle).</span>
        </div>
        <h2 className="kit-sous">Pour vos réseaux</h2>
        <p className="small muted">Une image prête à publier, avec votre QR et votre lien. Sur Instagram, ajoutez aussi votre lien en sticker.</p>
        <MarquerKit estId={id}>
          <a className="btn secondaire" href={`/manager/${id}/affiche/visuel.png?format=story`} download={`carte-${est.slug}-story.png`} data-testid="kit-story">Story (1080 × 1920)</a>
          <a className="btn secondaire" href={`/manager/${id}/affiche/visuel.png?format=post`} download={`carte-${est.slug}-post.png`} data-testid="kit-post">Publication (1080 × 1080)</a>
        </MarquerKit>
      </div>
      <div className={`feuille ${format}`}>
        {format === "chevalet" ? [affiche("g"), affiche("d")] : affiche("u")}
      </div>
      </div>
    </>
  );
}
