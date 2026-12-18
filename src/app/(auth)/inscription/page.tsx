import Link from "next/link";
import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { AuthForm } from "@/components/AuthForm";
import { SourceFields } from "@/components/SourceFields";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Créer un compte gérant", robots: { index: false } };

export default function Page() {
  return (
    <>
      <TopBar />
      <main className="wrap" style={{ maxWidth: 480, paddingTop: 32 }}>
        <h1>Créer votre compte gérant</h1>
        <p className="muted">Essai de 30 jours sans carte bancaire, à partir de l’activation de votre programme. Aucun passage automatique en payant.</p>
        <AuthForm action={signUp} submit="Créer mon compte" extra={<SourceFields />}
          fields={[{ name: "name", label: "Votre prénom", autoComplete: "given-name", required: false },
                   { name: "email", label: "Email professionnel", type: "email", autoComplete: "email" },
                   { name: "password", label: "Mot de passe (10 caractères minimum)", type: "password", autoComplete: "new-password" }]} />
        <p className="small muted">En créant votre compte, vous acceptez les <Link href="/cgv">conditions générales de vente</Link> et la <Link href="/confidentialite">politique de confidentialité</Link>.</p>
        <p>Vous avez reçu une invitation d’un gérant ? Créez votre compte ici avec la même adresse, puis rouvrez le lien d’invitation.</p>
        <p><Link href="/connexion">J’ai déjà un compte</Link></p>
      </main>
    </>
  );
}
