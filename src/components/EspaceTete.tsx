import Link from "next/link";
import { Logo } from "@/components/Logo";

/**
 * En-tête des espaces connectés (gérant, Sales, Admin) : bandeau bleu nuit de la marque,
 * logo clair, actions à droite et, si besoin, une rangée d'onglets.
 */
export function EspaceTete({ libelle, droite, onglets, accueil = "/manager" }: {
  libelle?: string; droite?: React.ReactNode; onglets?: React.ReactNode; accueil?: string;
}) {
  return (
    <header className="espace-tete no-print">
      <div className="wrap-wide espace-tete-in">
        <div className="espace-marque">
          <Link href={accueil} aria-label="Cumul8, mon espace" style={{ display: "inline-flex" }}><Logo variant="clair" /></Link>
          {libelle && <span className="espace-libelle">{libelle}</span>}
        </div>
        <nav className="espace-actions" aria-label="Compte">{droite}</nav>
      </div>
      {onglets && <div className="wrap-wide espace-onglets-wrap">{onglets}</div>}
    </header>
  );
}

/** Corps clair des espaces connectés, avec le léger dégradé qui prolonge le bandeau. */
export function EspaceCorps({ children, etroit, className = "" }: { children: React.ReactNode; etroit?: boolean; className?: string }) {
  return (
    <div className="espace-fond">
      <main className={`${etroit ? "wrap" : "wrap-wide"} espace-page ${className}`.trim()}>{children}</main>
    </div>
  );
}
