import type { Metadata } from "next";
import Link from "next/link";
import { EspaceCorps, EspaceTete } from "@/components/EspaceTete";
import { Onglets, type Onglet } from "@/components/Onglets";
import { signOut } from "@/app/(auth)/actions";
import "./sales.css";

export const metadata: Metadata = { title: "Cumul8 Sales", robots: { index: false, follow: false } };

const NAV: Onglet[] = [
  { href: "/sales/prospection", label: "Prospection" },
  { href: "/sales", label: "Pipeline", exact: true, aussi: ["/sales/prospect/"] }, { href: "/sales/relances", label: "Relances" },
  { href: "/sales/terrain", label: "Terrain" }, { href: "/sales/demos", label: "Démos" },
  { href: "/sales/simulateur", label: "Simulateur" }, { href: "/sales/import", label: "Import" },
  { href: "/sales/tableau-de-bord", label: "Tableau de bord" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <EspaceTete libelle="Sales" accueil="/sales" onglets={<Onglets label="Cumul8 Sales" items={NAV} />} droite={<>
        <Link href="/manager" className="espace-lien masque-mobile">Mes établissements</Link>
        <form action={signOut}><button className="btn fantome compact">Déconnexion</button></form>
      </>} />
      <EspaceCorps className="crm">{children}</EspaceCorps>
    </>
  );
}
