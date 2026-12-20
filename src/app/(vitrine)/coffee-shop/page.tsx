import type { Metadata } from "next";
import { PageMetierVue } from "@/components/vitrine/PageMetier";
import { PAGES_METIER } from "@/lib/pages-metier";

const p = PAGES_METIER["coffee-shop"];

export const metadata: Metadata = {
  title: { absolute: `${p.titreSeo} · Cumul8` },
  description: p.descriptionSeo,
  alternates: { canonical: "/coffee-shop" },
};

export default function Page() {
  return <PageMetierVue p={p} />;
}
