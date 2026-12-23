import type { Metadata } from "next";
import Link from "next/link";
import { Tarif } from "@/components/vitrine/Tarif";
import { Faq } from "@/components/vitrine/Faq";
import { Ico } from "@/components/vitrine/Icones";
import { PRICES, euros, yearlySavingCents } from "@/lib/pricing";

const DESCRIPTION = `Une seule formule : ${euros(PRICES.monthlyCents)} par mois sans engagement, ou ${euros(PRICES.yearlyCents)} par an. Tout inclus, par établissement. ${PRICES.trialDays} jours gratuits sans carte bancaire.`;

export const metadata: Metadata = {
  title: "Tarifs de la carte de fidélité digitale",
  description: DESCRIPTION,
  alternates: { canonical: "/tarifs" },
  openGraph: { type: "website", locale: "fr_FR", siteName: "Cumul8", url: "/tarifs", title: "Cumul8 · Une seule formule, tout inclus", description: DESCRIPTION },
};

const FAQ: [string, string][] = [
  ["Que se passe-t-il à la fin de l’essai ?", `Rien n’est prélevé automatiquement : l’essai de ${PRICES.trialDays} jours se fait sans carte bancaire. À la fin, vous choisissez de souscrire ou non. Sans souscription, plus de nouveaux tampons, mais les cadeaux déjà gagnés restent utilisables et vous gardez l’accès à vos données.`],
  ["Quelle différence entre mensuel et annuel ?", `Les fonctionnalités sont les mêmes. Le mensuel coûte ${euros(PRICES.monthlyCents)} chaque mois, sans engagement. L’annuel coûte ${euros(PRICES.yearlyCents)} payés en une fois, soit ${euros(yearlySavingCents)} de moins que douze mensualités.`],
  ["Puis-je arrêter quand je veux ?", "Au mensuel, oui : la résiliation prend effet à la fin du mois en cours, déjà payé. À l’annuel, l’année payée d’avance n’est pas remboursée ; vous pouvez arrêter le renouvellement avant l’échéance, on vous la rappelle par email au moins 30 jours avant."],
  ["J’ai plusieurs boutiques.", "Le prix s’entend par établissement : chaque boutique a sa carte, ses clients et son affiche. Écrivez-nous pour en parler."],
  ["Y a-t-il des frais cachés ?", "Non. Installation incluse, pas de frais de mise en service, pas de coût par client, par carte ou par message, pas de matériel à acheter."],
  ["Est-ce que je reçois une facture ?", "Oui, pour chaque paiement. Cumul8 relève de la franchise en base de TVA : le prix affiché est le prix payé."],
];

export default function Tarifs() {
  return (
    <>
      <section className="v-page-tete">
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap" style={{ position: "relative" }}>
          <span className="v-kicker">Tarifs</span>
          <h1>Votre carte de fidélité digitale. <span className="accent">Tout est inclus.</span></h1>
          <p>{PRICES.trialDays} jours gratuits pour essayer avec vos vrais clients. Sans carte bancaire, sans passage automatique en payant.</p>
        </div>
      </section>
      <section className="v-wrap" style={{ position: "relative" }}>
        <Tarif />
      </section>
      <section className="v-section">
        <div className="v-wrap">
          <div className="v-bandeau">
            <div><b>Vous voulez voir votre carte avant de vous décider ?</b><p>On prépare un aperçu gratuit à vos couleurs, sans créer de compte.</p></div>
            <Link className="v-btn secondaire" href="/contact#apercu" data-mesure="cta_apercu">Demander mon aperçu <Ico n="fleche" size={16} /></Link>
          </div>
        </div>
      </section>
      <section className="v-section" style={{ paddingTop: 0 }}>
        <div className="v-wrap">
          <Faq questions={FAQ} titre="Questions sur le tarif." intro={<>Tous les détails sont dans nos <Link href="/cgv">conditions générales de vente</Link>.</>} />
        </div>
      </section>
    </>
  );
}
