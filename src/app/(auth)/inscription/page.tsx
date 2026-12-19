import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { AuthForm } from "@/components/AuthForm";
import { SourceFields } from "@/components/SourceFields";
import { PRICES, euros } from "@/lib/pricing";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Créer un compte gérant", robots: { index: false } };

export default function Page() {
  return (
    <AuthShell
      etape="Étape 1 sur 3 · votre compte"
      titre="Créez votre carte de fidélité"
      sousTitre="Ensuite : confirmez votre email, puis personnalisez votre carte et imprimez votre affiche."
      encart={<><b>{PRICES.trialDays} jours offerts</b>, puis {euros(PRICES.monthlyCents)} par mois si vous continuez. Sans carte bancaire : rien n’est prélevé automatiquement.</>}
      pied={<>
        <p>Déjà un compte ? <Link href="/connexion">Se connecter</Link></p>
        <p className="small">Vous avez reçu une invitation d’un gérant ? Créez votre compte avec la même adresse, puis rouvrez le lien d’invitation.</p>
      </>}
    >
      <AuthForm action={signUp} submit="Créer mon compte" carte={false} extra={<>
        <SourceFields />
        <p className="small muted" style={{ marginTop: 14 }}>En créant votre compte, vous acceptez les <Link href="/cgv">conditions générales de vente</Link> et la <Link href="/confidentialite">politique de confidentialité</Link>.</p>
      </>}
        fields={[{ name: "name", label: "Votre prénom", autoComplete: "given-name", required: false, placeholder: "Camille" },
                 { name: "email", label: "Email professionnel", type: "email", autoComplete: "email", placeholder: "vous@moncommerce.fr" },
                 { name: "password", label: "Mot de passe", type: "password", autoComplete: "new-password", aide: "10 caractères minimum." }]} />
    </AuthShell>
  );
}
