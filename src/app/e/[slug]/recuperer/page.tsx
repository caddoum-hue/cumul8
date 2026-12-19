import type { Metadata } from "next";
import { RecoverForm } from "./RecoverForm";

export const metadata: Metadata = { title: "Récupérer ma carte", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <main className="recup">
      <div className="recup-icone" aria-hidden="true">🔑</div>
      <h1>Récupérer ma carte</h1>
      <p>Saisissez le code de récupération noté lors de la création de votre carte. L’ancien accès (autre téléphone, ancien lien) sera désactivé.</p>
      <RecoverForm slug={slug} />
    </main>
  );
}
