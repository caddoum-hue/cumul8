import type { Metadata } from "next";
import { DemoRequestForm } from "@/components/landing/DemoRequestForm";
import { Mascotte } from "@/components/Logo";
import { EDITEUR } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Contact, démo et aperçu gratuit de votre carte",
  description: "Recevez gratuitement un aperçu de votre carte de fidélité à vos couleurs, ou réservez une démo de Cumul8 en visio. Équipe basée à Toulouse.",
  alternates: { canonical: "/contact" },
};

export default async function Contact({ searchParams }: { searchParams: Promise<{ secteur?: string }> }) {
  const { secteur } = await searchParams;
  const s = typeof secteur === "string" ? secteur.slice(0, 30) : undefined;
  return (
    <>
      <section className="v-page-tete">
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap" style={{ position: "relative" }}>
          <Mascotte pose="salut" size={96} style={{ display: "block", margin: "0 auto 10px" }} />
          <span className="v-kicker">Contact</span>
          <h1>On vous montre tout. <span className="accent">Avec votre carte de fidélité.</span></h1>
          <p>Un aperçu gratuit de votre carte à vos couleurs, ou une démo en visio à l’heure qui vous arrange. Équipe basée à Toulouse, partout en France.</p>
        </div>
      </section>
      <section className="v-wrap" id="rendez-vous" data-mesure="demande-demo">
        <div className="v-contact">
          <div className="v-contact-bloc vedette" id="apercu">
            <span className="badge">Gratuit · sans engagement</span>
            <h2>Recevoir un aperçu de ma carte</h2>
            <p>Votre nom, vos couleurs, votre cadeau : vous voyez votre carte sur un téléphone avant de décider. Envoyé sous 48 h ouvrées.</p>
            <DemoRequestForm kind="apercu" secteur={s} />
          </div>
          <div className="v-contact-bloc" id="demo-visio">
            <h2>Demander une démo en visio</h2>
            <p>20 minutes pour faire le tour : la carte, le scan au comptoir, les messages et votre tableau de bord.</p>
            <DemoRequestForm secteur={s} />
          </div>
        </div>
        <p className="v-mention" style={{ marginTop: 22 }}>Une question rapide ? Écrivez-nous à <a className="lien" href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>.</p>
      </section>
    </>
  );
}
