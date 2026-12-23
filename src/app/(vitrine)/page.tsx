import type { Metadata } from "next";
import Link from "next/link";
import { Mascotte } from "@/components/Logo";
import { Carrousel } from "@/components/vitrine/Carrousel";
import { Etapes } from "@/components/vitrine/Etapes";
import { Situations } from "@/components/vitrine/Situations";
import { GrilleFonctions } from "@/components/vitrine/Fonctions";
import { DemoLive } from "@/components/vitrine/DemoLive";
import { Tarif } from "@/components/vitrine/Tarif";
import { Faq } from "@/components/vitrine/Faq";
import { Ico } from "@/components/vitrine/Icones";
import { qrSvg } from "@/lib/qr";
import { SITE_URL } from "@/lib/env";
import { PRICES, euros } from "@/lib/pricing";
import { TEST_ACCROCHE } from "@/lib/mesure";
import { NOUVEAUTES } from "@/lib/vitrine/offre";
import { MARQUE } from "@/lib/vitrine/donnees-structurees";
import { JsonLd } from "@/components/JsonLd";

const TITRE = "Cumul8 · La carte de fidélité digitale des commerces indépendants";
const DESCRIPTION = "Créez votre carte de fidélité digitale, récompensez vos habitués et gardez le contact avec eux sur leur téléphone. Sans appli pour vos clients. 30 jours gratuits, sans carte bancaire.";

export const metadata: Metadata = {
  title: { absolute: TITRE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "fr_FR", siteName: "Cumul8", url: "/", title: "Transformez chaque visite en envie de revenir.", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "Transformez chaque visite en envie de revenir.", description: DESCRIPTION },
};

// Test A/B sans cookie de l'accroche : variante forcée par ?v=a|b, sinon gardée le temps de l'onglet, sinon tirée au sort.
// Posée sur <html> avant l'affichage : aucun clignotement. Sans JavaScript, la variante a s'affiche.
const SCRIPT_VARIANTE = `(function(){try{var d=document.documentElement,k="c8_hv",p=new URLSearchParams(location.search).get("v"),v=(p==="a"||p==="b")?p:sessionStorage.getItem(k);if(v!=="a"&&v!=="b")v=Math.random()<0.5?"a":"b";sessionStorage.setItem(k,v);d.dataset.hv=v}catch(e){}})()`;

// Anciennes ancres de l'ancienne page d'accueil (liens déjà partagés en DM, bios, QR) : renvoyées vers les nouvelles pages.
const SCRIPT_ANCRES = `(function(){try{var h=location.hash,m={"#apercu":"/contact#apercu","#rendez-vous":"/contact","#videos":"/demo#videos","#metiers":"/fonctionnalites"},ici={"#essayer":"#demo-live","#simulateur":""};if(m[h]){var p=m[h].split("#");location.replace(p[0]+location.search+(p[1]?"#"+p[1]:""))}else if(h in ici){history.replaceState(null,"",location.pathname+location.search+ici[h]);if(ici[h])addEventListener("load",function(){var e=document.querySelector(ici[h]);e&&e.scrollIntoView()})}}catch(e){}})()`;

const FAQ: [string, string][] = [
  ["Mes clients doivent-ils télécharger une application ?", "Non. Ils scannent le QR code de votre comptoir avec l’appareil photo : la carte s’ouvre dans le navigateur. Ils peuvent ensuite l’ajouter à Apple Wallet ou Google Wallet, déjà présents sur leur téléphone."],
  ["Puis-je garder mon système de récompenses ?", "Oui. Vous choisissez ce qui donne un tampon, le nombre de tampons et le cadeau : le 11e café offert, une coupe à moitié prix, une viennoiserie… Le cadeau peut évoluer ensuite ; le nombre de tampons reste fixe une fois le premier tampon donné, par équité envers vos clients."],
  ["Comment valider un passage ?", "Votre client montre sa carte, votre équipe la scanne avec un téléphone ou une tablette et confirme. Le tampon s’ajoute, le cadeau se débloque tout seul quand la carte est pleine. Scanner l’affiche n’ajoute jamais de tampon."],
  ["Comment fonctionnent les notifications ?", `Elles partent vers les clients qui ont ajouté votre carte à Apple Wallet ou Google Wallet : ${NOUVEAUTES.groupes ? "une offre à tous ou à un groupe de clients" : "offre du jour"}, ${NOUVEAUTES.bienvenue ? "message de bienvenue, " : ""}rappel du cadeau oublié, relance des absents. Leur affichage dépend des réglages de chaque téléphone. Pour ne pas lasser : une offre par jour et trois par semaine au maximum.`],
  ["Ai-je besoin de matériel supplémentaire ?", "Non. Un smartphone ou une tablette avec appareil photo pour votre équipe, et l’affiche A5 générée par Cumul8, imprimée sur votre imprimante. Pas de terminal ni de caisse à brancher."],
  [`Que se passe-t-il après les ${PRICES.trialDays} jours gratuits ?`, `Rien n’est facturé automatiquement : vous choisissez de souscrire (${euros(PRICES.monthlyCents)} par mois ou ${euros(PRICES.yearlyCents)} par an) ou non. Sans souscription, vos clients ne reçoivent plus de nouveaux tampons, mais les cadeaux déjà gagnés restent utilisables et vous gardez l’accès à vos données.`],
];

export default async function Accueil() {
  const qr = await qrSvg(`${SITE_URL}/demo`, 0);
  return (
    <>
      <JsonLd data={MARQUE} />
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_ANCRES }} />
      {TEST_ACCROCHE.actif && <script dangerouslySetInnerHTML={{ __html: SCRIPT_VARIANTE }} />}

      <section className="v-hero">
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap">
          <div className="v-hero-txt">
            <h1 className="v-kicker">La carte de fidélité digitale des commerces indépendants</h1>
            <p className="v-accroche hv-a">Transformez chaque visite en <span className="accent">envie de revenir.</span></p>
            {TEST_ACCROCHE.actif && <p className="v-accroche hv-b">Faites de vos clients <span className="accent">des habitués.</span></p>}
            <p className="chapo">Créez votre carte de fidélité digitale, récompensez vos habitués et gardez le contact avec eux, directement sur leur téléphone.</p>
            <div className="ctas">
              <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement <span className="fl"><Ico n="fleche" size={16} /></span></Link>
              <Link className="v-btn secondaire" href="#demo-live">Voir la démo</Link>
            </div>
            <p className="rassure">
              <span><Ico n="check" size={16} />{PRICES.trialDays} jours gratuits</span>
              <span><Ico n="check" size={16} />Sans carte bancaire</span>
              <span><Ico n="check" size={16} />Sans appli pour vos clients</span>
            </p>
            <p className="prix-apres">Ensuite {euros(PRICES.monthlyCents)} par mois, sans engagement, si vous continuez.</p>
          </div>
        </div>
        <Carrousel />
      </section>

      <section className="v-section" id="comment">
        <div className="v-wrap">
          <div className="v-tete centre">
            <span className="v-kicker">Comment ça marche</span>
            <h2>Ils viennent. Ils cumulent. <span className="accent">Ils reviennent.</span></h2>
          </div>
          <Etapes qr={qr} />
        </div>
      </section>

      <section className="v-section" id="messages" style={{ paddingTop: 0 }}>
        <div className="v-wrap">
          <div className="v-tete">
            <span className="v-kicker">Et ensuite</span>
            <h2>Imaginez ce que vous <span className="accent">pourriez faire.</span></h2>
          </div>
          <Situations />
        </div>
      </section>

      <section className="v-section serre" style={{ paddingTop: 0 }}>
        <div className="v-wrap">
          <div className="v-chiffres v-apparait">
            <div className="v-chiffre"><b>0</b><span>application à télécharger pour vos clients</span></div>
            <div className="v-chiffre"><b>1</b><span>QR code au comptoir pour rejoindre votre programme</span></div>
            <div className="v-chiffre"><b>{PRICES.trialDays}<small>jours</small></b><span>d’essai gratuit, sans carte bancaire</span></div>
          </div>
          <div className="v-illustration v-apparait">
            <div className="cent" aria-hidden="true">100</div>
            <div>
              <p>Imaginez 100 habitués qui gardent votre carte dans leur téléphone. Vous lancez une nouveauté demain ? <span className="accent">Vous pouvez déjà leur en parler aujourd’hui.</span></p>
              <small>Chiffre donné à titre d’illustration.</small>
            </div>
          </div>
        </div>
      </section>

      <section className="v-section" id="fonctionnalites">
        <div className="v-wrap">
          <div className="v-tete centre">
            <span className="v-kicker">Fonctionnalités</span>
            <h2>Tout ce qu’il faut. <span className="accent">Rien de compliqué.</span></h2>
          </div>
          <GrilleFonctions />
          <p style={{ textAlign: "center", marginTop: 28 }}><Link className="v-btn secondaire" href="/fonctionnalites">Voir toutes les fonctionnalités <Ico n="fleche" size={16} /></Link></p>
        </div>
      </section>

      <section className="v-section" id="demo-live" style={{ scrollMarginTop: 80 }}>
        <div className="v-wrap"><DemoLive /></div>
      </section>

      <section className="v-section" id="tarifs" style={{ scrollMarginTop: 80 }}>
        <div className="v-wrap">
          <div className="v-tete centre">
            <span className="v-kicker">Tarif</span>
            <h2>Une seule formule pour <span className="accent">fidéliser vos clients.</span></h2>
          </div>
          <Tarif />
        </div>
      </section>

      <section className="v-section" id="faq" style={{ paddingTop: 0 }}>
        <div className="v-wrap">
          <Faq questions={FAQ} intro={<>Envie de voir votre propre carte avant de vous lancer ? <Link href="/contact#apercu" data-mesure="cta_apercu">Demandez un aperçu gratuit</Link>, ou réservez <Link href="/contact">une démo en visio</Link>.</>} />
        </div>
      </section>

      <section className="v-wrap">
        <div className="v-final">
          <Mascotte pose="fete" size={120} />
          <h2>Et si leur prochaine visite <span className="accent">commençait aujourd’hui ?</span></h2>
          <p>{PRICES.trialDays} jours gratuits. Sans carte bancaire. Sans engagement.</p>
          <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement <span className="fl"><Ico n="fleche" size={16} /></span></Link>
        </div>
      </section>
    </>
  );
}
