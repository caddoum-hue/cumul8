import Link from "next/link";
import { LIENS_METIER } from "@/lib/pages-metier";

/** Liens entre les pages métier (et la page Toulouse), en bas de page. */
export function AutresMetiers({ sauf, titre = "Et pour les autres commerces." }: { sauf: string; titre?: string }) {
  const liens = [...LIENS_METIER, { href: "/toulouse", nom: "Commerces de Toulouse" }].filter((l) => l.href !== sauf);
  return (
    <section className="v-section" style={{ paddingTop: 0 }}>
      <div className="v-wrap" style={{ textAlign: "center" }}>
        <h2 style={{ fontSize: "clamp(1.5rem, 3vw, 2.1rem)" }}>{titre}</h2>
        <nav className="v-ancres" aria-label="Pages par métier">
          {liens.map((l) => <Link key={l.href} href={l.href}>{l.nom}</Link>)}
        </nav>
      </div>
    </section>
  );
}
