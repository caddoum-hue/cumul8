import type { Metadata } from "next";
import Link from "next/link";
import { EspaceCorps, EspaceTete } from "@/components/EspaceTete";
import { OngletsEtablissement } from "@/components/Onglets";
import { signOut } from "@/app/(auth)/actions";

export const metadata: Metadata = { title: "Cumul8 Manager", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <EspaceTete libelle="Espace gérant" onglets={<OngletsEtablissement />} droite={<>
        <Link href="/manager" className="espace-lien masque-mobile">Mes établissements</Link>
        <form action={signOut}><button className="btn fantome compact">Déconnexion</button></form>
      </>} />
      <EspaceCorps>{children}</EspaceCorps>
    </>
  );
}
