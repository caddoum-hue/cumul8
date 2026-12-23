import Link from "next/link";
import { Pass } from "@/components/Pass";
import { carteExemple, designExemple } from "@/lib/vitrine/cartes";
import type { PageMetier } from "@/lib/pages-metier";
import { AutresMetiers } from "./AutresMetiers";
import { Notif, Telephone } from "./Notif";
import { DemoLive } from "./DemoLive";
import { Tarif } from "./Tarif";
import { Faq } from "./Faq";
import { Ico } from "./Icones";
import { PRICES } from "@/lib/pricing";

/** Page d'atterrissage par métier (/coffee-shop, /barbier, /restaurant…), au design du site vitrine. Commerce d'exemple fictif. */
export function PageMetierVue({ p }: { p: PageMetier }) {
  const c = carteExemple(p.exemple);
  const contact = `/contact?secteur=${encodeURIComponent(p.secteur)}#apercu`;
  return (
    <>
      <section className="v-page-tete" style={{ paddingBottom: 0 }}>
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap" style={{ position: "relative" }}>
          <span className="v-kicker">{p.kicker}</span>
          <h1 style={{ maxWidth: "20ch" }}>{p.titre} <span className="accent">{p.titreAccent}</span></h1>
          <p className="v-accroche-page">{p.accroche}</p>
          <p>{p.chapo}</p>
          <div className="ctas">
            <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement <span className="fl"><Ico n="fleche" size={16} /></span></Link>
            <Link className="v-btn secondaire" href={contact} data-mesure="cta_apercu">Voir ma carte en aperçu</Link>
          </div>
          <p className="v-mention" style={{ marginTop: 16 }}>{PRICES.trialDays} jours gratuits · Sans carte bancaire · Équipe basée à Toulouse, partout en France</p>
          <div style={{ width: 320, maxWidth: "100%", margin: "48px auto 0" }}>
            <Pass name={c.nom} color={c.bg} sector={c.icon} count={p.carte.threshold - 2} threshold={p.carte.threshold} reward={p.carte.reward}
              cardRef="EXEMPLE" animate={false} design={designExemple(c)} />
            <p className="v-mention">Commerce fictif, carte réalisée avec Cumul8.</p>
          </div>
        </div>
      </section>

      <section className="v-section">
        <div className="v-wrap">
          <div className="v-fonctions" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {p.arguments.map((a) => (
              <div key={a.titre} className="v-fonction" style={{ padding: 26 }}>
                <h3>{a.titre}</h3>
                <p>{a.texte}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="v-section" style={{ paddingTop: 0 }}>
        <div className="v-wrap">
          <div className="v-situations">
            <div>
              <span className="v-kicker">Idées de récompenses</span>
              <h2>Le cadeau qui parle <span className="accent">à vos clients.</span></h2>
              <div className="v-sit-liste" style={{ marginTop: 28 }}>
                {p.recompenses.map((r) => (
                  <div key={r.idee} className="v-sit" style={{ cursor: "default" }}>
                    <span className="q">{r.idee} <span className="gris" style={{ fontWeight: 500, fontSize: ".9rem" }}>· {r.tampons} tampons</span></span>
                    <span className="r">{r.pourquoi}</span>
                  </div>
                ))}
              </div>
            </div>
            <Telephone label={`Exemple de notification : ${p.carte.notif}`}>
              <Notif carte={c} texte={p.carte.notif} />
            </Telephone>
          </div>
        </div>
      </section>

      <section className="v-section" style={{ paddingTop: 0 }}>
        <div className="v-wrap">
          <div className="v-tete">
            <span className="v-kicker">Nos conseils</span>
            <h2>Comment régler <span className="accent">votre carte.</span></h2>
          </div>
          <div className="v-fonctions" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {p.reglages.map((r) => (
              <div key={r.titre} className="v-fonction" style={{ padding: 26 }}>
                <h3>{r.titre}</h3>
                <p>{r.texte}</p>
              </div>
            ))}
          </div>
          <p className="v-mention" style={{ marginTop: 18 }}>Des repères pour démarrer, pas des règles. La relance concerne les cartes ajoutées à Apple Wallet ou Google Wallet.</p>
        </div>
      </section>

      <section className="v-section" style={{ paddingTop: 0 }}><div className="v-wrap"><DemoLive /></div></section>

      <section className="v-section" style={{ paddingTop: 0 }} id="tarifs">
        <div className="v-wrap">
          <div className="v-tete centre"><span className="v-kicker">Tarif</span><h2>Une seule formule, <span className="accent">tout inclus.</span></h2></div>
          <Tarif />
        </div>
      </section>

      <section className="v-section" style={{ paddingTop: 0 }}>
        <div className="v-wrap">
          <Faq questions={p.faq} intro={<>Envie de voir votre carte d’abord ? <Link href={contact} data-mesure="cta_apercu">Demandez un aperçu gratuit</Link>.</>} />
        </div>
      </section>

      <AutresMetiers sauf={`/${p.slug}`} />
    </>
  );
}
