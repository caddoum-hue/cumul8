import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { AuthForm } from "@/components/AuthForm";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string; erreur?: string }> }) {
  const { suite, erreur } = await searchParams;
  return (
    <AuthShell
      titre="Connexion commerçant"
      sousTitre="Votre espace pour scanner les cartes, suivre vos clients et envoyer vos messages."
      pied={<p><Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link> · Pas encore de compte ? <Link href="/inscription">Créer un compte gérant</Link></p>}
    >
      {erreur && <p className="alert err">Lien invalide ou expiré. Reconnectez-vous ou recommencez.</p>}
      <AuthForm action={signIn} submit="Se connecter" hidden={{ suite: suite ?? "/manager" }} carte={false}
        fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email", placeholder: "vous@moncommerce.fr" },
                 { name: "password", label: "Mot de passe", type: "password", autoComplete: "current-password" }]} />
    </AuthShell>
  );
}
