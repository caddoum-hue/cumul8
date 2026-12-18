import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { loadDemo } from "@/lib/demo/load";
import { demoDesign, modele } from "@/lib/demo/modeles";
import { DemoExperience } from "./DemoExperience";

// Lien privé de démonstration envoyé par un commercial à un prospect. Non indexé, révocable, expirant.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const d = await loadDemo(token);
  return {
    title: d ? `Démo : la carte de fidélité de ${d.business_name}` : "Démo indisponible",
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
  };
}

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ apercu?: string }> }) {
  const { token } = await params;
  const { apercu } = await searchParams;
  // Le commercial ouvre sa propre démo avec ?apercu=1 : l'ouverture n'est pas comptée.
  const d = await loadDemo(token, apercu !== "1");
  if (!d) {
    return (
      <main className="wrap" style={{ maxWidth: 520, paddingTop: 56, textAlign: "center" }}>
        <Logo />
        <h1 style={{ marginTop: 24 }}>Cette démo n’est plus disponible</h1>
        <p className="muted">Le lien a expiré ou a été désactivé. Demandez un nouveau lien à votre contact Cumul8.</p>
        <p><Link href="/" className="btn secondaire">Découvrir Cumul8</Link></p>
      </main>
    );
  }
  return <DemoExperience d={d} design={demoDesign(d)} metier={modele(d.template).nom} />;
}
