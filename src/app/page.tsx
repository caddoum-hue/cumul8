import Link from "next/link";
import { TopBar } from "@/components/TopBar";

// Page d'accueil provisoire. La landing complète (démo interactive, calculateur) arrive en tranche 2.
export default function Home() {
  return (
    <>
      <TopBar right={<Link href="/connexion">Espace commerçant</Link>} />
      <main className="wrap">
        <h1>Donnez à vos clients une bonne raison de revenir.</h1>
        <p>
          Vos clients scannent un QR code et gardent leur carte sur leur téléphone. À chaque achat, votre équipe ajoute
          un tampon. Vous choisissez le cadeau.
        </p>
        <div className="row">
          <Link className="btn" href="/inscription">Essayer 30 jours gratuitement</Link>
          <Link className="btn secondaire" href="/connexion">Se connecter</Link>
        </div>
        <p className="muted small">Sans carte bancaire · 19,90 € HT/mois après l’essai si vous continuez</p>
      </main>
    </>
  );
}
