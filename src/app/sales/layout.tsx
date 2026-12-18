import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { signOut } from "@/app/(auth)/actions";
import "./sales.css";

export const metadata: Metadata = { title: "Cumul8 Sales", robots: { index: false, follow: false } };

const NAV: [string, string][] = [
  ["/sales", "Pipeline"], ["/sales/relances", "Relances"], ["/sales/terrain", "Terrain"], ["/sales/demos", "Démos"],
  ["/sales/simulateur", "Simulateur"], ["/sales/import", "Import"], ["/sales/tableau-de-bord", "Tableau de bord"],
];

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar dense right={<form action={signOut}><button className="btn secondaire compact">Déconnexion</button></form>} />
      <nav className="crm-nav no-print" aria-label="Cumul8 Sales">
        <div className="wrap-wide">{NAV.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</div>
      </nav>
      <main className="wrap-wide crm" style={{ paddingBottom: 48 }}>{children}</main>
    </>
  );
}
