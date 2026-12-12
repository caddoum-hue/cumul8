import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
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

export default function Home() {
  return (
    <>
      <TopBar right={<Link href="/connexion">Espace commerçant</Link>} />
      <main>
        <section className="wrap-wide" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 24, alignItems: "center", paddingBlock: 28 }}>
          <div>
            <h1 style={{ fontSize: "clamp(1.6rem, 5vw, 2.4rem)" }}>Donnez à vos clients une bonne raison de revenir.</h1>
            <p style={{ fontSize: "1.1rem" }}>
              Vos clients scannent un QR code et gardent leur carte sur leur téléphone. À chaque achat, votre équipe ajoute un tampon. Vous choisissez le cadeau.
            </p>
            <div className="row">
              <a className="btn secondaire" href="#demo">Tester la carte</a>
              <Link className="btn" href="/inscription">Essayer {PRICES.trialDays} jours gratuitement</Link>
            </div>
            <p className="small muted">Sans carte bancaire · {monthly} HT/mois après l’essai si vous continuez</p>
          </div>
          <div id="demo"><DemoCard /></div>
        </section>

        <section className="wrap-wide">
          <h2 style={{ fontSize: "1.5rem" }}>Comment ça marche</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16 }}>
            {[
              ["1. Le client scanne l’affiche", "Il ouvre sa carte en quelques secondes, sans compte ni mot de passe.", "/vues/affiche.png", 560, 794],
              ["2. Il présente sa carte à chaque achat", "La fois suivante, il rouvre sa carte depuis son écran d’accueil et montre son QR code.", "/vues/carte-client.png", 650, 2000],
              ["3. L’équipe ajoute le tampon", "Un scan, une confirmation. Le cadeau se débloque tout seul au bon nombre de tampons.", "/vues/comptoir.png", 983, 2000],
            ].map(([title, text, src, w, h]) => (
              <div key={title as string} className="card">
                <h3 style={{ marginTop: 0 }}>{title}</h3>
                <p>{text}</p>
                <Image src={src as string} alt={`Capture d’écran : ${title}`} width={w as number} height={h as number}
                  style={{ width: "100%", height: 320, objectFit: "cover", objectPosition: "top", borderRadius: 10, border: "1px solid var(--bord)" }} />
              </div>
            ))}
          </div>
        </section>

        <section className="wrap-wide">
          <h2 style={{ fontSize: "1.5rem" }}>Ce que vous y gagnez concrètement</h2>
          <ul style={{ fontSize: "1.05rem" }}>
            <li>Vos clients voient leur progression à chaque passage.</li>
            <li>Fini les cartes papier à réimprimer, perdues ou tamponnées en double.</li>
            <li>Vous suivez les cartes qui reviennent un autre jour, avec un taux de deuxième visite à 30 jours.</li>
            <li>Chaque tampon est validé par votre équipe : le QR code de l’affiche ne donne jamais de tampon.</li>
          </ul>
        </section>

        <section className="wrap-wide">
          <h2 style={{ fontSize: "1.5rem" }}>Simulez l’intérêt pour votre commerce</h2>
          <p className="muted">Modifiez les hypothèses. Les pertes sont affichées aussi clairement que les gains.</p>
          <Calculator />
        </section>

        <section className="wrap-wide">
          <h2 style={{ fontSize: "1.5rem" }}>Prix</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16 }}>
            <div className="card"><h3>Mensuel</h3><p style={{ fontSize: "1.8rem", fontWeight: 800, margin: 0 }}>{monthly} HT<span className="small muted"> / mois</span></p><p>Sans engagement de durée.</p></div>
            <div className="card"><h3>Annuel</h3><p style={{ fontSize: "1.8rem", fontWeight: 800, margin: 0 }}>{yearly} HT<span className="small muted"> / an</span></p><p>Payé d’avance, soit {euros(yearlySavingCents)} d’économie par an.</p></div>
          </div>
          <p className="muted">Une seule offre par établissement, installation incluse. Essai {PRICES.trialDays} jours sans carte bancaire, sans passage automatique en payant.</p>
        </section>

        <section className="wrap-wide">
          <h2 style={{ fontSize: "1.5rem" }}>Questions fréquentes</h2>
          {FAQ.map(([q, a]) => (
            <details key={q} className="card" style={{ marginBlock: 8 }}>
              <summary style={{ fontWeight: 700, cursor: "pointer" }}>{q}</summary>
              <p style={{ marginBottom: 0 }}>{a}</p>
            </details>
          ))}
        </section>

        <section className="wrap" id="rendez-vous">
          <h2 style={{ fontSize: "1.5rem" }}>Une démo dans votre commerce à Toulouse</h2>
          <DemoRequestForm />
        </section>
      </main>
      <footer className="wrap-wide small muted" style={{ paddingBlock: 24 }}>Cumul8 · Toulouse · Mentions légales et politique de confidentialité : en cours de rédaction.</footer>
    </>
  );
}
