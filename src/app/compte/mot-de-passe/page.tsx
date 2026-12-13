import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { AuthForm } from "@/components/AuthForm";
import { updatePassword } from "@/app/(auth)/actions";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false } };

export default function Page() {
  return (
    <>
      <TopBar />
      <main className="wrap" style={{ maxWidth: 480, paddingTop: 32 }}>
        <h1>Choisir un nouveau mot de passe</h1>
        <AuthForm action={updatePassword} submit="Enregistrer"
          fields={[{ name: "password", label: "Nouveau mot de passe (10 caractères minimum)", type: "password", autoComplete: "new-password" }]} />
      </main>
    </>
  );
}
