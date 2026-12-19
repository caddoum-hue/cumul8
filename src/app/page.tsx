import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { Mascotte } from "@/components/Logo";
import { DemoCard } from "@/components/landing/DemoCard";
import { Calculator } from "@/components/landing/Calculator";
import { DemoRequestForm } from "@/components/landing/DemoRequestForm";
import { ParcoursAnime } from "@/components/landing/ParcoursAnime";
import { RESEAUX } from "@/lib/reseaux";
import { TEST_ACCROCHE } from "@/lib/mesure";
import { Pass } from "@/components/Pass";
import { qrSvg } from "@/lib/qr";
import { METIERS } from "@/lib/metiers";
import { SITE_URL } from "@/lib/env";
import { PRICES, euros, yearlySavingCents } from "@/lib/pricing";
import { SiteFooter } from "@/components/Legal";
import { TVA_MENTION } from "@/lib/legal";

export const metadata: Metadata = {
  title: { absolute: "Cumul8 · La carte de fidélité digitale des commerces indépendants" },
  description: "Vos clients scannent un QR code et gardent leur carte de fidélité sur leur téléphone. Votre équipe valide chaque tampon, Cumul8 rappelle le cadeau et relance les absents. Essai 30 jours sans carte bancaire.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website", locale: "fr_FR", siteName: "Cumul8",
    title: "La carte de fidélité qui fait revenir vos habitués.",
    description: "Carte de fidélité à tampons sur téléphone, sans application. Pour cafés, snacks, boulangeries, barbiers et tous les commerces indépendants.",
  },
};

const monthly = euros(PRICES.monthlyCents);
const yearly = euros(PRICES.yearlyCents);

const FAQ: [string, string][] = [
  ["Quel matériel faut-il ?", "Un smartphone ou une tablette avec un appareil photo pour l’équipe, et l’affiche imprimée au comptoir. Pas de caisse à brancher, pas de terminal à acheter."],
  ["Faut-il une connexion internet ?", "Oui, au comptoir, pour enregistrer chaque tampon. Sans réseau, l’écran indique clairement que rien n’a été enregistré et le vendeur peut réessayer sans risque de double tampon."],
  ["Puis-je envoyer des messages à mes clients ?", "Oui, aux clients qui ont ajouté leur carte à Apple Wallet ou Google Wallet : une promo ou une nouveauté quand vous voulez, un rappel automatique du cadeau à récupérer et, si vous l’activez, une relance des clients absents. Ils reçoivent une notification sur leur téléphone. Une carte restée dans le navigateur ne reçoit pas de notification. Pour ne pas les lasser : 1 promo par jour et 3 par semaine au maximum, un seul rappel par cadeau, une seule relance par absence."],
  ["Mon client doit-il installer une application ?", "Non. Il scanne le QR code de l’affiche avec l’appareil photo et sa carte s’ouvre dans le navigateur. Il peut l’ajouter à son écran d’accueil."],
  ["Et si le client perd sa carte ou change de téléphone ?", "À la création, la carte fournit un code de récupération et un lien privé. Avec l’un des deux, le client retrouve ses tampons ; l’ancien accès est alors désactivé. Sans ces éléments, une carte effacée du navigateur ne peut pas être retrouvée."],
  ["Qui fixe les conditions du cadeau ?", "Vous : l’achat qui donne un tampon, le nombre de tampons et le cadeau, avec vos conditions affichées sur la carte. Pour être équitable avec vos clients, le nombre de tampons ne change plus après le premier tampon ; le cadeau, lui, peut évoluer."],
  ["Comment se passe la fin de l’essai ?", `L’essai dure ${PRICES.trialDays} jours à partir de l’activation, sans carte bancaire. Rien n’est facturé automatiquement : vous choisissez de souscrire ou non. Sans souscription, plus de nouveaux tampons, mais les cadeaux déjà gagnés restent utilisables et vous gardez l’accès à vos données.`],
  ["Puis-je résilier ?", `L’abonnement mensuel est sans engagement de durée. La formule annuelle (${yearly} par an) est payée d’avance. Détails dans nos conditions générales de vente.`],
  ["Quelles données sont collectées ?", "Aucun nom, téléphone ni date de naissance n’est demandé pour créer sa carte : elle repose sur un identifiant aléatoire, avec ses tampons et ses cadeaux. Si le client ajoute sa carte à Apple Wallet ou Google Wallet, nous gardons aussi l’identifiant technique nécessaire pour lui envoyer vos messages. Le détail est dans notre politique de confidentialité, et vous pouvez exporter les données de votre établissement à tout moment."],
  ["Vous êtes où ?", "Cumul8 est conçu et opéré à Toulouse, et fonctionne pour les commerces de toute la France : tout se fait en ligne. Autour de Toulouse, on peut aussi passer vous montrer Cumul8 au comptoir."],
];

const MESSAGES: { kind: string; titre: string; txt: string; notif: string; quand: string }[] = [
  { kind: "Rappel cadeau", titre: "Le cadeau oublié", txt: "Un client a gagné son cadeau mais ne revient pas ? Cumul8 le lui rappelle tout seul, une fois.",
    notif: "Votre cadeau vous attend : un café offert. Passez le récupérer !", quand: "il y a 2 h" },
  { kind: "Message du jour", titre: "La promo du jour", txt: "Une nouveauté, une offre, un horaire exceptionnel : écrivez-le, vos clients le reçoivent sur leur téléphone.",
    notif: "Aujourd’hui seulement : le 2e café à moitié prix ☕", quand: "maintenant" },
  { kind: "Relance", titre: "Le client qui s’éloigne", txt: "Sans passage depuis 30 jours (vous choisissez) ? Activez la relance : elle part toute seule, avant qu’il ne prenne ses habitudes ailleurs.",
    notif: "Ça fait un moment ! Plus que 2 tampons avant votre cadeau. À bientôt ?", quand: "hier" },
];

// Test A/B sans cookie : variante forcée par ?v=a|b (liens suivis), sinon gardée le temps de l'onglet, sinon tirée au sort.
// Posée sur <html> avant l'affichage du premier écran : aucun clignotement. Sans JavaScript, la variante a s'affiche.
const SCRIPT_VARIANTE = `(function(){try{var d=document.documentElement,k="c8_hv",p=new URLSearchParams(location.search).get("v"),v=(p==="a"||p==="b")?p:sessionStorage.getItem(k);if(v!=="a"&&v!=="b")v=Math.random()<0.5?"a":"b";sessionStorage.setItem(k,v);d.dataset.hv=v}catch(e){}})()`;

const VIDEOS = [
  { src: "dernier-tampon", titre: "Le dernier tampon" },
  { src: "client-qui-ne-revient-pas", titre: "Le client qui ne revient pas" },
  { src: "fin-de-la-carte-papier", titre: "La fin de la carte papier" },
];

const Ico = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const ATOUTS: [string, string, string][] = [
  ["M3 17l6-6 4 4 8-8M15 7h6v6", "Ils voient leur progression", "La carte se met à jour en direct au comptoir. Chaque passage rapproche du cadeau, et ça se voit."],
  ["M4 19V9M10 19V5M16 19v-7M22 19H2", "Vous mesurez le retour", "Cartes revenues un autre jour, taux de deuxième visite à 30 jours : des chiffres simples, sans jargon."],
  ["M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0", "Vous les faites revenir", "Promo du jour, rappel du cadeau oublié, relance des absents : un message sur leur téléphone, via leur Wallet."],
  ["M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3ZM9 12l2 2 4-4", "Validation sécurisée par votre équipe", "Chaque tampon est validé au comptoir par votre équipe. Scanner l’affiche ouvre la carte, sans ajouter de tampon."],
];
const COMPARATIF: [string, boolean, boolean][] = [
  ["Dans le téléphone du client, pas au fond d’un tiroir", false, true],
  ["Tampons validés par l’équipe, protégés contre le double tampon", false, true],
  ["Progression visible en temps réel", false, true],
  ["Statistiques de retour des clients", false, true],
  ["Promos et relances sur le téléphone du client", false, true],
  ["Rien à réimprimer", false, true],
  ["Aucune application à installer", true, true],
];

export default async function Home() {
  const qrHero = await qrSvg(SITE_URL, 0);
  return (
    <>
      <TopBar sombre right={<>
        <a href="#comment" className="masque-mobile masque-tablette">Comment ça marche</a>
        <a href="#messages" className="masque-mobile">Relances</a>
        <a href="#essayer" className="masque-mobile">Démo</a>
        <a href="#simulateur" className="masque-mobile">Simulateur</a>
        <a href="#tarifs" className="masque-mobile">Tarifs</a>
        <a href="#rendez-vous" className="masque-mobile masque-tablette">Rendez-vous</a>
        <Link href="/connexion">Se connecter</Link>
        <Link className="btn clair masque-mobile" href="/inscription">Essayer 30 jours</Link>
      </>} />
      <main>
        <section className="hero-sombre">
          <div className="wrap-wide hero3">
            {TEST_ACCROCHE.actif && <script dangerouslySetInnerHTML={{ __html: SCRIPT_VARIANTE }} />}
            <div className="hero3-txts">
              <div className="hero3-txt hv-a" data-variante="a">
                <span className="pastille"><b>{PRICES.trialDays} jours offerts</b> Sans carte bancaire, sans engagement</span>
                <h1>La carte de fidélité qui fait revenir vos <em>habitués.</em></h1>
                <p className="lead">
                  Une carte à tampons dans le téléphone de vos clients, sans appli. Votre équipe valide chaque passage, Cumul8 rappelle le cadeau et relance ceux qui ne reviennent plus.
                </p>
                <div className="row">
                  <Link className="btn clair" href="/inscription" data-mesure="cta_essai">Créer ma carte <span className="fleche">→</span></Link>
                  <a className="btn fantome" href="#rendez-vous">Demander une démo</a>
                </div>
                <p className="sous">Sans carte bancaire · {monthly}/mois après l’essai si vous continuez</p>
                <p className="hero3-local"><a href="#apercu" data-mesure="cta_apercu">Aperçu de votre carte offert</a> · Équipe basée à Toulouse, partout en France</p>
              </div>
              {TEST_ACCROCHE.actif && (
                <div className="hero3-txt hv-b" data-variante="b">
                  <span className="pastille"><b>Aperçu offert</b> Votre carte à vos couleurs, sans engagement</span>
                  <h1 className="h1-b">Vos clients sont déjà venus. <em>Donnez-leur une raison de revenir.</em></h1>
                  <p className="lead">
                    Une carte de fidélité à tampons dans leur téléphone, sans appli. Votre équipe valide chaque passage, Cumul8 rappelle le cadeau et relance les absents.
                  </p>
                  <div className="row">
                    <a className="btn clair" href="#apercu" data-mesure="cta_apercu">Voir ma carte gratuitement <span className="fleche">→</span></a>
                    <Link className="btn fantome" href="/inscription" data-mesure="cta_essai">Essayer pendant {PRICES.trialDays} jours</Link>
                  </div>
                  <p className="sous">Aperçu envoyé sous 48 h ouvrées · Essai sans carte bancaire · {monthly}/mois ensuite si vous continuez</p>
                  <p className="hero3-local">Équipe basée à Toulouse, partout en France · <a href="#rendez-vous">Demander une démo</a></p>
                </div>
              )}
            </div>
            <ParcoursAnime qr={qrHero} />
          </div>
        </section>

        <div className="wrap-wide bande-confiance">
          {["Aucune appli à installer", "Aucun matériel à acheter", "Aucun nom ni téléphone requis pour créer sa carte", `Essai ${PRICES.trialDays} jours sans carte bancaire`].map((t) => (
            <span key={t}><Ico d="M20 6 9 17l-5-5" />{t}</span>
          ))}
        </div>

        <section className="wrap-wide section" id="messages">
          <div className="messages-landing">
            <div>
              <span className="kicker">Récompenses, rappels et relances</span>
              <div className="section-titre" style={{ marginBottom: 24 }}>
                <h2>Le cadeau les motive. <em>Les rappels les font revenir.</em></h2>
                <p>Chaque passage rapproche du cadeau que vous avez choisi. Et quand la carte est ajoutée à Apple Wallet ou Google Wallet, Cumul8 envoie pour vous le rappel du cadeau oublié et la relance des absents, en notification, à votre nom.</p>
              </div>
              <div className="messages-liste">
                {MESSAGES.map((m) => (
                  <div key={m.kind} className="message-item">
                    <span className="tag accent">{m.kind}</span>
                    <h3>{m.titre}</h3>
                    <p>{m.txt}</p>
                  </div>
                ))}
              </div>
              <p className="small muted" style={{ marginTop: 18 }}>Tout se règle en deux minutes dans votre espace. Promos limitées à 1 par jour et 3 par semaine, un seul rappel par cadeau, une seule relance par absence : vos clients restent contents de vous lire. Les notifications concernent les cartes ajoutées à Apple Wallet ou Google Wallet.</p>
            </div>
            <div className="ecran-verrou" aria-label="Exemple de notifications sur un téléphone">
              <div className="ev-heure"><span>mardi 16 décembre</span><strong>10:02</strong></div>
              {MESSAGES.map((m) => (
                <div key={m.kind} className="ev-notif">
                  <div className="ev-icone" aria-hidden="true">M</div>
                  <div style={{ minWidth: 0 }}>
                    <div className="ev-tete"><strong>Café Moka</strong><span>{m.quand}</span></div>
                    <div className="ev-texte">{m.notif}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="wrap-wide section" id="comment">
          <div className="section-titre">
            <span className="kicker">Comment ça marche</span>
            <h2>Trois gestes. <em>Rien à installer.</em></h2>
            <p>Pas de caisse à brancher, pas d’appli à télécharger. Une affiche au comptoir et le téléphone de votre équipe suffisent.</p>
          </div>
          <div className="grille-3">
            <div className="card etape">
              <div className="scene">
                <div className="pastilles-couleur">{["#5B3A29", "#C2410C", "#24364F", "#2F6B4F", "#E3A63B"].map((c) => <i key={c} style={{ background: c }} />)}</div>
                <Pass name="Café Moka" sector="cafe" color="#5B3A29" count={3} threshold={10} reward="Le 11e café offert" animate={false}
                  style={{ width: 260, marginTop: 64, transform: "scale(.86)", transformOrigin: "top center" }} />
              </div>
              <div className="txt"><span className="num">01</span><h3>Créez votre carte</h3><p>Nom, couleurs, tampons et cadeau. Votre programme est en ligne dès l’activation.</p></div>
            </div>
            <div className="card etape">
              <div className="scene">
                <div className="mini-affiche">
                  <div className="h">Carte de fidélité<b>Café Moka</b></div>
                  <div className="q" dangerouslySetInnerHTML={{ __html: qrHero }} />
                  <p>Scannez, c’est votre carte.</p>
                </div>
              </div>
              <div className="txt"><span className="num">02</span><h3>Affichez le QR code</h3><p>L’affiche A5 est générée pour vous, prête à imprimer et à poser près de la caisse.</p></div>
            </div>
            <div className="card etape">
              <div className="scene">
                <Pass name="Café Moka" sector="cafe" color="#5B3A29" count={4} threshold={10} reward="Le 11e café offert" animate={false}
                  style={{ width: 260, transform: "scale(.86) rotate(-3deg)" }} />
                <div className="toast"><b>+1 tampon</b>Carte mise à jour</div>
              </div>
              <div className="txt"><span className="num">03</span><h3>Scannez en caisse</h3><p>Depuis le téléphone de l’équipe : un scan, une confirmation. Le cadeau se débloque tout seul.</p></div>
            </div>
          </div>
        </section>

        <section className="wrap-wide section" id="videos" style={{ paddingTop: 0 }}>
          <div className="section-titre centre">
            <span className="kicker">En vidéo</span>
            <h2>Cumul8 en 30 secondes. <em>Sans le son, ça marche aussi.</em></h2>
            <p>Les commerces des vidéos sont fictifs. Retrouvez-en d’autres sur nos comptes.</p>
          </div>
          <div className="videos-grille">
            {VIDEOS.map((vd) => (
              <figure key={vd.src} className="video-carte">
                <video src={`/videos/${vd.src}.mp4`} poster={`/videos/${vd.src}.jpg`} controls muted playsInline preload="none" width={540} height={960} aria-label={vd.titre} />
                <figcaption>{vd.titre}</figcaption>
              </figure>
            ))}
          </div>
          <div className="reseaux-liens">
            {RESEAUX.map((r) => (
              <a key={r.nom} className="btn secondaire" href={r.url} target="_blank" rel="noopener noreferrer">Suivre {r.compte} sur {r.nom}</a>
            ))}
          </div>
        </section>

        <section className="wrap-wide section" id="metiers" style={{ paddingTop: 0 }}>
          <div className="section-titre centre">
            <span className="kicker">Pour chaque métier</span>
            <h2>Une carte à vos couleurs, <em>avec le cadeau qui parle à vos clients.</em></h2>
            <p>Café offert, coupe offerte, viennoiserie offerte : vous choisissez le nombre de tampons et la récompense, Cumul8 s’occupe du reste.</p>
          </div>
          <div className="metiers-vitrine">
            {METIERS.filter((m) => m.id !== "autre").map((m) => (
              <a key={m.id} href="#simulateur" className="metier-tuile">
                <span className="metier-tuile-emoji" aria-hidden="true">{m.emoji}</span>
                <b>{m.nom}</b>
                <span>{m.S} {m.unites} → {m.cadeau}</span>
              </a>
            ))}
          </div>
          <p className="centre-txt muted small" style={{ marginTop: 14 }}>Votre métier n’est pas dans la liste ? La carte s’adapte à tous les commerces de proximité.</p>
        </section>

        <section className="wrap-wide section" id="essayer" style={{ paddingTop: 0 }}>
          <div className="essai">
            <div>
              <span className="kicker">Démo interactive</span>
              <div className="section-titre" style={{ marginBottom: 20 }}>
                <h2>Du premier scan au cadeau. <em>Essayez comme un client.</em></h2>
                <p>Ajoutez des tampons, débloquez le cadeau, utilisez-le. C’est exactement ce que vit votre client au comptoir.</p>
              </div>
              <ul className="liste-ok" style={{ fontSize: "1.02rem" }}>
                <li>La carte s’ouvre dans le navigateur, sans compte ni mot de passe.</li>
                <li>Le client l’ajoute à son écran d’accueil en deux gestes.</li>
                <li>Le surplus de tampons est conservé après chaque cadeau.</li>
              </ul>
              <p className="small muted" style={{ marginTop: 18 }}>Simulation dans votre navigateur. En vrai, seul le personnel ajoute les tampons.</p>
            </div>
            <DemoCard />
          </div>
        </section>

        <section className="wrap-wide">
          <div className="bandeau-sombre section bandeau-simu">
            <div className="section-titre">
              <span className="kicker" style={{ color: "#FF9A80" }}>Simulateur</span>
              <h2>Ce que la carte peut vous coûter ou rapporter, <em style={{ color: "#8FA3D9" }}>dans votre métier.</em></h2>
              <p>Choisissez votre commerce, mettez vos chiffres et comparez trois scénarios : sans effet, 3 % ou 5 % de passages en plus. Les pertes s’affichent aussi clairement que les gains.</p>
            </div>
            <div style={{ color: "var(--encre)" }} id="simulateur"><Calculator /></div>
          </div>
        </section>

        <section className="wrap-wide section" style={{ paddingTop: 0 }}>
          <div className="section-titre centre">
            <span className="kicker">Ce que vous y gagnez</span>
            <h2>La carte papier, <em>en mieux.</em></h2>
            <p>Le même rituel que vos clients connaissent déjà, sans ses défauts.</p>
          </div>
          <div className="grille-4">
            {ATOUTS.map(([d, t, txt]) => (
              <div key={t} className="atout"><span className="ico"><Ico d={d} /></span><h3>{t}</h3><p>{txt}</p></div>
            ))}
          </div>
          <div style={{ maxWidth: 760, margin: "48px auto 0" }}>
            <table className="comparatif">
              <thead><tr><th></th><th>Carte papier</th><th className="nous" style={{ color: "var(--encre)" }}>Cumul8</th></tr></thead>
              <tbody>
                {COMPARATIF.map(([l, a, b]) => (
                  <tr key={l}><td>{l}</td><td className={a ? "oui" : "non"}>{a ? "✓" : "—"}</td><td className={`nous ${b ? "oui" : "non"}`}>{b ? "✓" : "—"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="wrap-wide section" id="tarifs">
          <div className="section-titre centre">
            <span className="kicker">Tarifs</span>
            <h2>Un prix simple. <em>Un mois pour essayer.</em></h2>
            <p>Une seule offre par établissement, installation incluse. Essai {PRICES.trialDays} jours sans carte bancaire, sans passage automatique en payant.</p>
          </div>
          <div className="grille-2" style={{ maxWidth: 840, marginInline: "auto" }}>
            <div className="card prix">
              <h3>Mensuel</h3>
              <p className="montant">{monthly} <small>/ mois</small></p>
              <p className="muted">Sans engagement de durée.</p>
              <ul className="liste-ok"><li>Carte client, scan au comptoir, cadeaux</li><li>Messages et relances via le Wallet</li><li>Tableau de bord et exports CSV</li><li>Affiche A5 prête à imprimer</li><li>Toute votre équipe au comptoir</li></ul>
              <Link className="btn secondaire large" style={{ marginTop: 14 }} href="/inscription">Commencer l’essai gratuit</Link>
            </div>
            <div className="card prix vedette">
              <span className="badge">2 mois offerts</span>
              <h3>Annuel</h3>
              <p className="montant">{yearly} <small>/ an</small></p>
              <p className="muted">Payé d’avance, soit {euros(yearlySavingCents)} d’économie par an.</p>
              <ul className="liste-ok"><li>Tout ce qui est inclus au mensuel</li><li>Une seule facture par an</li><li>Installation incluse</li><li>Toute votre équipe au comptoir</li></ul>
              <Link className="btn accent large" style={{ marginTop: 14 }} href="/inscription">Commencer l’essai gratuit</Link>
            </div>
          </div>
          <p className="small muted" style={{ textAlign: "center", marginTop: 18 }}>Prix nets par établissement, sans TVA à ajouter ({TVA_MENTION}). <Link href="/cgv">Conditions générales de vente</Link>.</p>
        </section>

        <section className="wrap-wide section" id="faq" style={{ paddingTop: 0 }}>
          <div className="grille-faq">
            <div className="section-titre"><span className="kicker">FAQ</span><h2>Questions <em>fréquentes.</em></h2>
              <p>Une autre question ? <a href="#rendez-vous">Demandez une démo</a>, on vous répond.</p></div>
            <div>
              {FAQ.map(([q, a]) => (
                <details key={q} className="card" style={{ marginBlock: 10, boxShadow: "none" }}>
                  <summary style={{ fontWeight: 550, cursor: "pointer", fontSize: "1.04rem" }}>{q}</summary>
                  <p className="muted" style={{ margin: "12px 0 0" }}>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="wrap-wide section" id="rendez-vous" style={{ paddingTop: 0 }}>
          <div className="section-titre centre">
            <Mascotte pose="salut" size={110} style={{ margin: "0 auto 6px", display: "block" }} />
            <span className="kicker">Démo ou aperçu gratuit</span>
            <h2>On vous montre tout. <em>Avec votre carte.</em></h2>
            <p>Une démo en visio à l’heure qui vous arrange, ou un aperçu gratuit de votre carte à vos couleurs, envoyé sous 48 h ouvrées. Équipe basée à Toulouse : autour de Toulouse, on peut aussi passer au comptoir.</p>
          </div>
          <div className="grille-2 formulaires">
            <div id="apercu" className="form-bloc vedette">
              <span className="badge-gratuit">Gratuit · sans engagement</span>
              <h3>Recevoir un aperçu gratuit</h3>
              <p className="muted small">Votre nom, vos couleurs, votre cadeau : vous voyez votre carte sur un téléphone avant de décider. Sans engagement.</p>
              <DemoRequestForm kind="apercu" />
            </div>
            <div className="form-bloc">
              <h3>Demander une démo en visio</h3>
              <p className="muted small">20 minutes pour faire le tour : la carte, le scan au comptoir, les relances et votre tableau de bord.</p>
              <DemoRequestForm />
            </div>
          </div>
        </section>

        <section className="wrap-wide" style={{ paddingBottom: 72 }}>
          <div className="bandeau-sombre section" style={{ textAlign: "center", paddingInline: 24 }}>
            <Mascotte pose="fete" size={150} style={{ margin: "0 auto 10px", display: "block" }} />
            <h2 style={{ fontSize: "clamp(2rem, 4.5vw, 3.2rem)", letterSpacing: "-0.045em", margin: "0 auto 14px", maxWidth: "16ch" }}>Votre première carte, en ligne aujourd’hui.</h2>
            <p className="muted" style={{ fontSize: "1.1rem", marginBottom: 26 }}>{PRICES.trialDays} jours d’essai. Sans carte bancaire. Sans engagement.</p>
            <Link className="btn clair" style={{ minHeight: 54 }} href="/inscription">Créer ma carte <span className="fleche">→</span></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
