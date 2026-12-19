import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { Mascotte } from "@/components/Logo";
import { SiteFooter } from "@/components/Legal";
import { DemoCard } from "@/components/landing/DemoCard";
import { Calculator } from "@/components/landing/Calculator";
import { DemoRequestForm } from "@/components/landing/DemoRequestForm";
import { ParcoursAnime } from "@/components/landing/ParcoursAnime";
import { qrSvg } from "@/lib/qr";
import { SITE_URL } from "@/lib/env";
import { PRICES, euros } from "@/lib/pricing";
import { TVA_MENTION } from "@/lib/legal";
import type { PageMetier } from "@/lib/pages-metier";

const Coche = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);

/** Page d'atterrissage d'un métier : mêmes briques que l'accueil, contenu propre au métier. */
export async function PageMetierVue({ p }: { p: PageMetier }) {
  const qr = await qrSvg(SITE_URL, 0);
  return (
    <>
      <TopBar sombre right={<>
        <a href="#demo" className="masque-mobile masque-tablette">Démo</a>
        <a href="#simulateur" className="masque-mobile">Simulateur</a>
        <a href="#questions" className="masque-mobile masque-tablette">Questions</a>
        <Link href="/connexion">Se connecter</Link>
        <a className="btn clair masque-mobile" href="#apercu" data-mesure="cta_apercu">Voir ma carte gratuitement</a>
      </>} />
      <main data-page-metier={p.slug}>
        <section className="hero-sombre">
          <div className="wrap-wide hero3">
            <div className="hero3-txt">
              <span className="pastille"><b>{p.kicker}</b> Aperçu offert, essai {PRICES.trialDays} jours sans carte bancaire</span>
              <h1 className="h1-b">{p.titre} <em>{p.titreAccent}</em></h1>
              <p className="lead">{p.chapo}</p>
              <div className="row">
                <a className="btn clair" href="#apercu" data-mesure="cta_apercu">Voir ma carte gratuitement <span className="fleche">→</span></a>
                <Link className="btn fantome" href="/inscription" data-mesure="cta_essai">Essayer pendant {PRICES.trialDays} jours</Link>
              </div>
              <p className="sous">Commerce de démonstration fictif · {euros(PRICES.monthlyCents)}/mois après l’essai si vous continuez</p>
              <p className="hero3-local">Équipe basée à Toulouse, partout en France · <a href="#rendez-vous">Demander une démo</a></p>
            </div>
            <ParcoursAnime qr={qr} carte={p.carte} />
          </div>
        </section>

        <div className="wrap-wide bande-confiance">
          {["Aucune appli à installer", "Aucun matériel à acheter", "Aucun nom ni téléphone requis pour créer sa carte", `Essai ${PRICES.trialDays} jours sans carte bancaire`].map((t) => (
            <span key={t}><Coche />{t}</span>
          ))}
        </div>

        <section className="wrap-wide section">
          <div className="section-titre centre">
            <span className="kicker">{p.kicker}</span>
            <h2>Fait pour votre comptoir. <em>Pas pour une grande chaîne.</em></h2>
          </div>
          <div className="grille-3">
            {p.arguments.map((a) => <div key={a.titre} className="atout"><h3>{a.titre}</h3><p>{a.texte}</p></div>)}
          </div>
        </section>

        <section className="wrap-wide section" id="recompenses" style={{ paddingTop: 0 }}>
          <div className="section-titre centre">
            <span className="kicker">Idées de récompense</span>
            <h2>Le cadeau qui parle <em>à vos clients.</em></h2>
            <p>Trois idées pour démarrer. Vous choisissez le cadeau et le nombre de tampons, affichés sur la carte de vos clients.</p>
          </div>
          <div className="grille-3">
            {p.recompenses.map((r) => (
              <div key={r.idee} className="atout recompense">
                <span className="tag accent">{r.tampons} tampons</span>
                <h3>{r.idee}</h3>
                <p>{r.pourquoi}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="wrap-wide section" id="demo" style={{ paddingTop: 0 }}>
          <div className="essai">
            <div>
              <span className="kicker">Démo interactive</span>
              <div className="section-titre" style={{ marginBottom: 20 }}>
                <h2>Essayez la carte <em>comme un client.</em></h2>
                <p>Ajoutez des tampons, débloquez le cadeau, utilisez-le. En vrai, seul votre équipe ajoute les tampons, après un scan au comptoir.</p>
              </div>
              <p className="small muted">Simulation dans votre navigateur, avec un commerce fictif.</p>
            </div>
            <DemoCard initial={p.demo} />
          </div>
        </section>

        <section className="wrap-wide">
          <div className="bandeau-sombre section bandeau-simu">
            <div className="section-titre">
              <span className="kicker" style={{ color: "#FF9A80" }}>Simulateur</span>
              <h2>Ce que la carte peut vous coûter ou rapporter, <em style={{ color: "#8FA3D9" }}>avec vos chiffres.</em></h2>
              <p>Trois scénarios : sans effet, 3 % ou 5 % de passages en plus. Les pertes s’affichent aussi clairement que les gains.</p>
            </div>
            <div style={{ color: "var(--encre)" }} id="simulateur"><Calculator metierInitial={p.metierId} /></div>
          </div>
        </section>

        <section className="wrap-wide section" id="questions">
          <div className="grille-faq">
            <div className="section-titre"><span className="kicker">Questions</span><h2>Ce qu’on nous <em>demande souvent.</em></h2>
              <p>Une autre question ? <a href="#rendez-vous">Demandez une démo</a>, on vous répond.</p></div>
            <div>
              {p.faq.map(([q, a]) => (
                <details key={q} className="card" style={{ marginBlock: 10, boxShadow: "none" }}>
                  <summary style={{ fontWeight: 550, cursor: "pointer", fontSize: "1.04rem" }}>{q}</summary>
                  <p className="muted" style={{ margin: "12px 0 0" }}>{a}</p>
                </details>
              ))}
            </div>
          </div>
          <p className="small muted" style={{ textAlign: "center", marginTop: 18 }}>Prix nets par établissement ({TVA_MENTION}). <Link href="/cgv">Conditions générales de vente</Link>.</p>
        </section>

        <section className="wrap-wide section" id="rendez-vous" style={{ paddingTop: 0 }}>
          <div className="section-titre centre">
            <Mascotte pose="salut" size={110} style={{ margin: "0 auto 6px", display: "block" }} />
            <span className="kicker">Aperçu gratuit</span>
            <h2>Voyez votre carte <em>avant de décider.</em></h2>
            <p>Envoyez le nom de votre commerce et votre Instagram : on prépare la maquette de votre carte à vos couleurs, sous 48 h ouvrées. Aucun compte n’est créé.</p>
          </div>
          <div className="grille-2 formulaires">
            <div id="apercu" className="form-bloc vedette">
              <span className="badge-gratuit">Gratuit · sans engagement</span>
              <h3>Recevoir un aperçu gratuit</h3>
              <p className="muted small">4 informations, 30 secondes.</p>
              <DemoRequestForm kind="apercu" secteur={p.secteur} />
            </div>
            <div className="form-bloc">
              <h3>Ou une démo en visio</h3>
              <p className="muted small">20 minutes pour faire le tour : la carte, le scan au comptoir, les relances et le tableau de bord.</p>
              <DemoRequestForm secteur={p.secteur} />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
