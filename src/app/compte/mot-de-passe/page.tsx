import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { AuthForm } from "@/components/AuthForm";
import { updatePassword } from "@/app/(auth)/actions";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false } };

export default function Page() {
  return (
    <AuthShell panneau={false} titre="Choisir un nouveau mot de passe"
      sousTitre="Vos autres appareils seront déconnectés par sécurité."
      pied={<p><Link href="/manager">Aller à mon espace</Link></p>}>
      <AuthForm action={updatePassword} submit="Enregistrer" carte={false}
        fields={[{ name: "password", label: "Nouveau mot de passe", type: "password", autoComplete: "new-password", aide: "10 caractères minimum." }]} />
    </AuthShell>
  );
}
