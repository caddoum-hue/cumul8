import type { Metadata } from "next";
import { PageMetierVue } from "@/components/landing/PageMetier";
import { PAGES_METIER } from "@/lib/pages-metier";

const p = PAGES_METIER["barbier"];

// Prototype : non indexé tant que Kader ne l'a pas validé (retirer robots et ajouter au sitemap ensuite).
export const metadata: Metadata = {
  title: { absolute: `${p.titreSeo} · Cumul8` },
  description: p.descriptionSeo,
  alternates: { canonical: "/barbier" },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <PageMetierVue p={p} />;
}
