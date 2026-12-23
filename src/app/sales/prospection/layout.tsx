import Link from "next/link";
import "./prospection.css";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="prosp">
      <nav className="prosp-nav" aria-label="Prospection">
        <Link href="/sales/prospection">Tableau</Link>
        <Link href="/sales/prospection/session">Ma session</Link>
        <Link href="/sales/prospection/terrain">Terrain</Link>
        <Link href="/sales/prospection/import">Importer</Link>
      </nav>
      {children}
    </div>
  );
}
