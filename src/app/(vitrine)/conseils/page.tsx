import type { Metadata } from "next";
import Link from "next/link";
import { CONSEILS } from "@/lib/vitrine/conseils";

const DESCRIPTION = "Des conseils simples pour fidéliser les clients d’un commerce indépendant : choisir sa récompense, comparer papier et digital, calculer le coût, faire revenir ses clients.";

export const metadata: Metadata = {
  title: "Conseils pour fidéliser ses clients",
  description: DESCRIPTION,
  alternates: { canonical: "/conseils" },
  openGraph: { type: "website", locale: "fr_FR", siteName: "Cumul8", url: "/conseils", title: "Cumul8 · Conseils pour fidéliser ses clients", description: DESCRIPTION },
};

export default function Conseils() {
  return (
    <>
      <section className="v-page-tete">
        <div className="v-halo" aria-hidden="true" />
        <div className="v-wrap" style={{ position: "relative" }}>
          <span className="v-kicker">Conseils</span>
          <h1>Fidéliser ses clients, <span className="accent">sans se compliquer la vie.</span></h1>
          <p>Des réponses courtes aux questions que se posent les commerçants indépendants.</p>
        </div>
      </section>
      <section className="v-section" style={{ paddingTop: 0 }}>
        <div className="v-wrap v-conseils">
          {CONSEILS.map((c) => (
            <Link key={c.slug} href={`/conseils/${c.slug}`} className="v-fonction" style={{ padding: 28 }}>
              <h2>{c.titre.replace(/ ([:?])/g, "\u00a0$1")}</h2>
              <p>{c.chapo}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
