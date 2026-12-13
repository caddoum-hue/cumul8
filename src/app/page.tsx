import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { Logo } from "@/components/Logo";
import { DemoCard } from "@/components/landing/DemoCard";
import { Calculator } from "@/components/landing/Calculator";
import { DemoRequestForm } from "@/components/landing/DemoRequestForm";
import { PRICES, euros, yearlySavingCents } from "@/lib/pricing";

export const metadata: Metadata = {
  title: { absolute: "Cumul8 · Carte de fidélité à tampons sur téléphone pour commerces à Toulouse" },
  description: "Vos clients scannent un QR code et gardent leur carte de fidélité sur leur téléphone. Votre équipe ajoute un tampon à chaque achat. Essai 30 jours sans carte bancaire.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website", locale: "fr_FR", siteName: "Cumul8",
    title: "Donnez à vos clients une bonne raison de revenir.",
    description: "Carte de fidélité à tampons sur téléphone, sans application. Pour cafés, snacks et commerces indépendants à Toulouse.",
  },
};

const monthly = euros(PRICES.monthlyCents);
const yearly = euros(PRICES.yearlyCents);

const FAQ: [string, string][] = [
  ["Quel matériel faut-il ?", "Un smartphone ou une tablette avec un appareil photo pour l’équipe, et l’affiche imprimée au comptoir. Pas de caisse à brancher, pas de terminal à acheter."],
  ["Faut-il une connexion internet ?", "Oui, au comptoir, pour enregistrer chaque tampon. Sans réseau, l’écran indique clairement que rien n’a été enregistré et le vendeur peut réessayer sans risque de double tampon."],
  ["Mon client doit-il installer une application ?", "Non. Il scanne le QR code de l’affiche avec l’appareil photo et sa carte s’ouvre dans le navigateur. Il peut l’ajouter à son écran d’accueil."],
  ["Et si le client perd sa carte ou change de téléphone ?", "À la création, la carte fournit un code de récupération et un lien privé. Avec l’un des deux, le client retrouve ses tampons ; l’ancien accès est alors désactivé. Sans ces éléments, une carte effacée du navigateur ne peut pas être retrouvée."],
  ["Qui fixe les conditions du cadeau ?", "Vous : l’achat qui donne un tampon, le nombre de tampons et le cadeau, avec vos conditions affichées sur la carte. Pour être équitable avec vos clients, seuil et cadeau ne changent plus après le premier tampon."],
  ["Comment se passe la fin de l’essai ?", `L’essai dure ${PRICES.trialDays} jours à partir de l’activation, sans carte bancaire. Rien n’est facturé automatiquement : vous choisissez de souscrire ou non. Sans souscription, plus de nouveaux tampons, mais les cadeaux déjà gagnés restent utilisables et vous gardez l’accès à vos données.`],
  ["Puis-je résilier ?", `L’abonnement mensuel est sans engagement de durée. La formule annuelle (${yearly} HT) est payée d’avance.`],
  ["Quelles données sont collectées ?", "La carte ne contient aucune donnée personnelle : pas de nom, pas de téléphone, pas de date de naissance. Vous pouvez exporter les données de votre établissement à tout moment."],
];

const ATOUTS: [string, string, string][] = [
  ["📈", "Ils voient leur progression", "La carte se met à jour en direct au comptoir. Chaque passage rapproche du cadeau, et ça se voit."],
  ["🗑️", "Fini le papier", "Plus de cartes à réimprimer, perdues au fond d’un sac ou tamponnées en double."],
  ["🔁", "Vous mesurez le retour", "Cartes revenues un autre jour, taux de deuxième visite à 30 jours : des chiffres simples, sans jargon."],
  ["🔒", "Zéro triche", "Chaque tampon est validé par votre équipe. Le QR code de l’affiche ne donne jamais de tampon."],
];

export default function Home() {
  return (
    <>
      <TopBar right={<>
        <a href="#tarifs" className="masque-mobile">Tarifs</a>
        <Link href="/connexion">Espace commerçant</Link>
      </>} />
      <main>
        <section className="wrap-wide hero">
          <div>
            <span className="eyebrow">Fidélité sans application · Toulouse</span>
            <h1>Donnez à vos clients une bonne raison de <em>revenir.</em></h1>
            <p className="lead">
              Vos clients scannent un QR code et gardent leur carte sur leur téléphone. À chaque achat, votre équipe ajoute un tampon. Vous choisissez le cadeau.
            </p>
            <div className="row">
              <Link className="btn accent" href="/inscription">Essayer {PRICES.trialDays} jours gratuitement</Link>
              <a className="btn secondaire" href="#demo">Tester la carte</a>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>Sans carte bancaire · {monthly} HT/mois après l’essai si vous continuez</p>
            <div className="preuves"><span>Rien à installer</span><span>Installation incluse</span><span>Aucune donnée perso</span></div>
          </div>
          <div id="demo"><DemoCard /></div>
        </section>

        <section className="wrap-wide section">
          <div className="section-titre">
            <p className="kicker">Comment ça marche</p>
            <h2>Trois gestes, zéro friction.</h2>
            <p>Pas de caisse à brancher, pas d’appli à télécharger. Une affiche au comptoir et le téléphone de votre équipe suffisent.</p>
          </div>
          <div className="grille-3">
            {[
              ["Le client scanne l’affiche", "Il ouvre sa carte en quelques secondes, sans compte ni mot de passe.", "/vues/affiche.png", 560, 794],
              ["Il présente sa carte à chaque achat", "La fois suivante, il rouvre sa carte depuis son écran d’accueil et montre son QR code.", "/vues/carte-client.png", 650, 1300],
              ["L’équipe ajoute le tampon", "Un scan, une confirmation. Le cadeau se débloque tout seul au bon nombre de tampons.", "/vues/comptoir.png", 650, 1300],
            ].map(([title, text, src, w, h], i) => (
              <div key={title as string} className="card etape">
                <div className="txt">
                  <span className="num">{i + 1}</span>
                  <h3>{title}</h3>
                  <p className="muted" style={{ margin: 0 }}>{text}</p>
                </div>
                <div className="visuel">
                  <Image src={src as string} alt={`Capture d’écran : ${title}`} width={w as number} height={h as number} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="wrap-wide">
          <div className="bandeau-sombre section" style={{ paddingInline: "clamp(20px, 5vw, 56px)" }}>
            <div className="section-titre">
              <p className="kicker" style={{ color: "var(--tomate)" }}>Ce que vous y gagnez</p>
              <h2>La carte papier, en mieux.</h2>
              <p>Le même rituel que vos clients connaissent déjà, sans ses défauts.</p>
            </div>
            <div className="grille-2" style={{ gap: 28 }}>
              {ATOUTS.map(([ico, t, d]) => (
                <div key={t} className="atout">
                  <span className="ico" aria-hidden="true" style={{ background: "rgba(255,255,255,.08)" }}>{ico}</span>
                  <div><h3 style={{ color: "#fff" }}>{t}</h3><p className="muted">{d}</p></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="wrap-wide section">
          <div className="section-titre">
            <p className="kicker">Simulateur</p>
            <h2>Simulez l’intérêt pour votre commerce</h2>
            <p>Modifiez les hypothèses. Les pertes sont affichées aussi clairement que les gains.</p>
          </div>
          <Calculator />
        </section>

        <section className="wrap-wide section" id="tarifs" style={{ paddingTop: 16 }}>
          <div className="section-titre">
            <p className="kicker">Tarifs</p>
            <h2>Un prix simple. Un mois pour essayer.</h2>
            <p>Une seule offre par établissement, installation incluse. Essai {PRICES.trialDays} jours sans carte bancaire, sans passage automatique en payant.</p>
          </div>
          <div className="grille-2" style={{ maxWidth: 820 }}>
            <div className="card prix">
              <h3>Mensuel</h3>
              <p className="montant">{monthly} <small>HT / mois</small></p>
              <p className="muted">Sans engagement de durée.</p>
              <ul className="liste-ok"><li>Carte client, scan au comptoir, cadeaux</li><li>Tableau de bord et exports CSV</li><li>Affiche A5 prête à imprimer</li></ul>
              <Link className="btn secondaire large" style={{ marginTop: 12 }} href="/inscription">Commencer l’essai</Link>
            </div>
            <div className="card prix vedette">
              <span className="badge">2 mois offerts</span>
              <h3>Annuel</h3>
              <p className="montant">{yearly} <small>HT / an</small></p>
              <p className="muted">Payé d’avance, soit {euros(yearlySavingCents)} d’économie par an.</p>
              <ul className="liste-ok"><li>Tout ce qui est inclus au mensuel</li><li>Une seule facture par an</li><li>Installation incluse</li></ul>
              <Link className="btn accent large" style={{ marginTop: 12 }} href="/inscription">Commencer l’essai</Link>
            </div>
          </div>
        </section>

        <section className="wrap-wide section" style={{ paddingTop: 16 }}>
          <div className="section-titre"><p className="kicker">FAQ</p><h2>Questions fréquentes</h2></div>
          <div style={{ maxWidth: 820 }}>
            {FAQ.map(([q, a]) => (
              <details key={q} className="card" style={{ marginBlock: 10, boxShadow: "none" }}>
                <summary style={{ fontWeight: 650, cursor: "pointer", fontSize: "1.05rem" }}>{q}</summary>
                <p className="muted" style={{ margin: "12px 0 0" }}>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="wrap section" id="rendez-vous" style={{ paddingTop: 16 }}>
          <div className="section-titre" style={{ textAlign: "center", marginInline: "auto" }}>
            <p className="kicker">On passe vous voir</p>
            <h2>Une démo dans votre commerce à Toulouse</h2>
            <p>On vient au comptoir, entre deux rushs, pour vous montrer la carte et le scan en vrai.</p>
          </div>
          <DemoRequestForm />
        </section>
      </main>
      <footer className="pied">
        <div className="wrap-wide row small muted" style={{ justifyContent: "space-between", paddingBlock: 28 }}>
          <Logo size="sm" />
          <span>Toulouse · Mentions légales et politique de confidentialité : en cours de rédaction.</span>
        </div>
      </footer>
    </>
  );
}
