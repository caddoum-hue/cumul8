import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { AuthForm } from "@/components/AuthForm";
import { forgotPassword } from "../actions";

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false } };

export default function Page() {
  return (
    <>
      <TopBar />
      <main className="wrap" style={{ maxWidth: 480, paddingTop: 32 }}>
        <h1>Mot de passe oublié</h1>
        <AuthForm action={forgotPassword} submit="Recevoir un lien"
          fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} />
      </main>
    </>
  );
}
