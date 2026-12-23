import type { Metadata } from "next";
import Link from "next/link";
import { DemoComplete } from "@/components/vitrine/DemoComplete";
import { Ico } from "@/components/vitrine/Icones";
import { RESEAUX } from "@/lib/reseaux";
import { PRICES } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Démo interactive de la carte de fidélité",
  description: "Essayez Cumul8 sans inscription : la carte de votre client d’un côté, l’écran de votre équipe de l’autre. Tampon, cadeau, remise au comptoir.",
  alternates: { canonical: "/demo" },
};

const VIDEOS = [
  { src: "dernier-tampon", titre: "Le dernier tampon" },
  { src: "client-qui-ne-revient-pas", titre: "Le client qui ne revient pas" },
  { src: "fin-de-la-carte-papier", titre: "La fin de la carte papier" },
];

export default function Demo() {
  return (
    <>
      <section className="v-page-tete">
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap" style={{ position: "relative" }}>
          <span className="v-kicker">Démo interactive · sans inscription</span>
          <h1>Essayez la carte de fidélité digitale, <span className="accent">en vrai.</span></h1>
          <p>À gauche, la carte de votre client. À droite, l’écran de votre équipe. Scannez, ajoutez des tampons, débloquez le cadeau, remettez-le.</p>
        </div>
      </section>
      <section className="v-wrap"><DemoComplete /></section>
      <section className="v-section" id="videos">
        <div className="v-wrap">
          <div className="v-tete centre">
            <span className="v-kicker">En vidéo</span>
            <h2>Cumul8 en 30 secondes.</h2>
            <p>Les commerces des vidéos sont fictifs.</p>
          </div>
          <div className="v-videos">
            {VIDEOS.map((v) => (
              <figure key={v.src}>
                <video src={`/videos/${v.src}.mp4`} poster={`/videos/${v.src}.jpg`} controls muted playsInline preload="none" width={540} height={960} aria-label={v.titre} />
                <figcaption>{v.titre}</figcaption>
              </figure>
            ))}
          </div>
          <p style={{ textAlign: "center", marginTop: 24, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            {RESEAUX.map((r) => <a key={r.nom} className="v-btn secondaire petit" href={r.url} target="_blank" rel="noopener noreferrer">{r.nom} {r.compte}</a>)}
          </p>
        </div>
      </section>
      <section className="v-wrap">
        <div className="v-final">
          <h2>Prêt à créer <span className="accent">la vôtre ?</span></h2>
          <p>{PRICES.trialDays} jours gratuits. Sans carte bancaire.</p>
          <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement <span className="fl"><Ico n="fleche" size={16} /></span></Link>
        </div>
      </section>
    </>
  );
}
