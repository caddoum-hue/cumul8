import Link from "next/link";
import { TopBar } from "./TopBar";
import { Logo } from "./Logo";
import { EDITEUR, MAJ_LEGALE, aCompleter } from "@/lib/legal";

// Affiche une donnée de l'éditeur ; surlignée tant qu'elle reste à compléter.
export function V({ k }: { k: keyof typeof EDITEUR }) {
  const v = EDITEUR[k];
  return aCompleter(v) ? <mark className="a-completer">{v}</mark> : <>{v}</>;
}

export function SiteFooter() {
  return (
    <footer className="pied">
      <div className="wrap-wide pied-in small muted">
        <Logo size="sm" />
        <nav aria-label="Informations légales" className="pied-liens">
          <Link href="/cgv">CGV</Link>
          <Link href="/mentions-legales">Mentions légales</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>
        </nav>
        <span>© {new Date().getFullYear()} Cumul8</span>
      </div>
    </footer>
  );
}

export function LegalPage({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <>
      <TopBar right={<Link href="/">Accueil</Link>} />
      <main className="wrap legal">
        <h1>{titre}</h1>
        <p className="muted small">Dernière mise à jour : {MAJ_LEGALE}</p>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
