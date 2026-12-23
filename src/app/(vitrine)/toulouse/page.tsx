import type { Metadata } from "next";
import Link from "next/link";
import { Pass } from "@/components/Pass";
import { JsonLd } from "@/components/JsonLd";
import { AutresMetiers } from "@/components/vitrine/AutresMetiers";
import { DemoLive } from "@/components/vitrine/DemoLive";
import { Faq } from "@/components/vitrine/Faq";
import { Ico } from "@/components/vitrine/Icones";
import { Tarif } from "@/components/vitrine/Tarif";
import { PRICES, euros } from "@/lib/pricing";
import { carteExemple, designExemple } from "@/lib/vitrine/cartes";
import { filAriane } from "@/lib/vitrine/donnees-structurees";

const TITRE = "Carte de fidélité digitale à Toulouse pour commerces · Cumul8";
const DESCRIPTION = "Cumul8, la carte de fidélité digitale conçue à Toulouse pour les commerces indépendants : cafés, restaurants, coiffeurs, boulangeries. Sans appli pour vos clients, essai 30 jours sans carte bancaire.";

export const metadata: Metadata = {
  title: { absolute: TITRE },
  description: DESCRIPTION,
  alternates: { canonical: "/toulouse" },
  openGraph: { type: "website", locale: "fr_FR", siteName: "Cumul8", url: "/toulouse", title: TITRE, description: DESCRIPTION },
};

const SITUATIONS = [
  { titre: "En centre-ville, le choix est partout", texte: "Entre le Capitole, les Carmes et Saint-Cyprien, un client a dix adresses à deux rues. Une carte à votre nom, déjà commencée, lui donne une raison de choisir la vôtre." },
  { titre: "Dans les quartiers, tout repose sur les habitués", texte: "Aux Minimes, à Saint-Agne ou à la Côte Pavée, on vit de ceux qui reviennent. Vous voyez combien de cartes reviennent, et vous pouvez relancer celles qu’on ne voit plus." },
  { titre: "L’été, la ville se vide", texte: "Étudiants partis, bureaux au ralenti : en septembre, il faut reprendre les habitudes. Un message aux clients qui ont votre carte dans leur Wallet, et vous annoncez votre réouverture." },
];

const FAQ: [string, string][] = [
  ["Cumul8 est vraiment une équipe toulousaine ?", "Oui. Cumul8 est conçu et édité à Toulouse. Nos clients peuvent être partout en France, mais c’est ici que tout se fabrique."],
  ["Comment se passe la mise en route ?", "Vous créez votre carte en ligne, vous imprimez l’affiche avec votre QR code et vous donnez votre premier tampon. Si vous préférez être accompagné, on le fait avec vous en visio."],
  ["Je peux voir ma carte avant de m’inscrire ?", "Oui. Envoyez-nous le nom de votre commerce et votre Instagram ou votre site : on prépare un aperçu gratuit à vos couleurs."],
  ["Mes clients doivent-ils télécharger une application ?", "Non. Ils scannent le QR code du comptoir et leur carte s’ouvre dans le navigateur. Ils peuvent ensuite l’ajouter à Apple Wallet ou Google Wallet."],
  ["Combien ça coûte ?", `${PRICES.trialDays} jours d’essai sans carte bancaire, puis ${euros(PRICES.monthlyCents)} par mois sans engagement, ou ${euros(PRICES.yearlyCents)} par an. Rien n’est facturé automatiquement à la fin de l’essai.`],
];

export default function Toulouse() {
  const c = carteExemple("matcha");
  return (
    <>
      <JsonLd data={filAriane("Toulouse", "/toulouse")} />
      <section className="v-page-tete" style={{ paddingBottom: 0 }}>
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap" style={{ position: "relative" }}>
          <span className="v-kicker">Conçue à Toulouse</span>
          <h1>La carte de fidélité digitale <span className="accent">des commerces toulousains.</span></h1>
          <p className="v-accroche-page">Une équipe d’ici, pour les commerces d’ici.</p>
          <p>Vos clients gardent votre carte à tampons dans leur téléphone, sans appli. Votre équipe valide chaque passage en un scan. Et vous gardez le contact entre deux visites.</p>
          <div className="ctas">
            <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement <span className="fl"><Ico n="fleche" size={16} /></span></Link>
            <Link className="v-btn secondaire" href="/contact#apercu" data-mesure="cta_apercu">Voir ma carte en aperçu</Link>
          </div>
          <p className="v-mention" style={{ marginTop: 16 }}>{PRICES.trialDays} jours gratuits · Sans carte bancaire · Sans engagement</p>
          <div style={{ width: 320, maxWidth: "100%", margin: "48px auto 0" }}>
            <Pass name={c.nom} color={c.bg} sector={c.icon} count={c.tampons} threshold={c.seuil} reward={c.cadeau} cardRef="EXEMPLE" animate={false} design={designExemple(c)} />
            <p className="v-mention">Commerce fictif, carte réalisée avec Cumul8.</p>
          </div>
        </div>
      </section>

      <section className="v-section">
        <div className="v-wrap">
          <div className="v-tete">
            <span className="v-kicker">Vos clients, votre quartier</span>
            <h2>Le prochain passage <span className="accent">se joue après le premier.</span></h2>
          </div>
          <div className="v-fonctions" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {SITUATIONS.map((s) => (
              <div key={s.titre} className="v-fonction" style={{ padding: 26 }}>
                <h3>{s.titre}</h3>
                <p>{s.texte}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <AutresMetiers sauf="/toulouse" titre="Votre métier, vos réglages." />

      <section className="v-section" style={{ paddingTop: 0 }}><div className="v-wrap"><DemoLive /></div></section>

      <section className="v-section" style={{ paddingTop: 0 }} id="tarifs">
        <div className="v-wrap">
          <div className="v-tete centre"><span className="v-kicker">Tarif</span><h2>Une seule formule, <span className="accent">tout inclus.</span></h2></div>
          <Tarif />
        </div>
      </section>

      <section className="v-section" style={{ paddingTop: 0 }}>
        <div className="v-wrap">
          <Faq questions={FAQ} intro={<>Envie de nous parler ? <Link href="/contact">Réservez une démo en visio</Link>.</>} />
        </div>
      </section>
    </>
  );
}
