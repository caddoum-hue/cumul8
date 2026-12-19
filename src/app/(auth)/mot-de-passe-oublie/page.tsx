import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { AuthForm } from "@/components/AuthForm";
import { forgotPassword } from "../actions";

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false } };

export default function Page() {
  return (
    <AuthShell panneau={false} titre="Mot de passe oublié"
      sousTitre="Indiquez l’email de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe."
      pied={<p><Link href="/connexion">Retour à la connexion</Link></p>}>
      <AuthForm action={forgotPassword} submit="Recevoir un lien" carte={false}
        fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email", placeholder: "vous@moncommerce.fr" }]} />
    </AuthShell>
  );
}
