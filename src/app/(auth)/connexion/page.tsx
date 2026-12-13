import Link from "next/link";
import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { AuthForm } from "@/components/AuthForm";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string; erreur?: string }> }) {
  const { suite, erreur } = await searchParams;
  return (
    <>
      <TopBar />
      <main className="wrap" style={{ maxWidth: 480, paddingTop: 32 }}>
        <h1>Connexion commerçant</h1>
        {erreur && <p className="alert err">Lien invalide ou expiré. Reconnectez-vous ou recommencez.</p>}
        <AuthForm action={signIn} submit="Se connecter" hidden={{ suite: suite ?? "/manager" }}
          fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" },
                   { name: "password", label: "Mot de passe", type: "password", autoComplete: "current-password" }]} />
        <p><Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link> · <Link href="/inscription">Créer un compte gérant</Link></p>
      </main>
    </>
  );
}
