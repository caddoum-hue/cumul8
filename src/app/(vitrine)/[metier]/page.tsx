import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageMetierVue } from "@/components/vitrine/PageMetier";
import { JsonLd } from "@/components/JsonLd";
import { PAGES_METIER } from "@/lib/pages-metier";
import { filAriane } from "@/lib/vitrine/donnees-structurees";

type Props = { params: Promise<{ metier: string }> };

// Seules les pages de PAGES_METIER existent ; toute autre adresse à la racine reste une 404.
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(PAGES_METIER).map((metier) => ({ metier }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = PAGES_METIER[(await params).metier];
  if (!p) return {};
  const title = `${p.titreSeo} · Cumul8`;
  return {
    title: { absolute: title },
    description: p.descriptionSeo,
    alternates: { canonical: `/${p.slug}` },
    openGraph: { type: "website", locale: "fr_FR", siteName: "Cumul8", url: `/${p.slug}`, title, description: p.descriptionSeo },
  };
}

export default async function Page({ params }: Props) {
  const p = PAGES_METIER[(await params).metier];
  if (!p) notFound();
  return (
    <>
      <JsonLd data={filAriane(p.lien, `/${p.slug}`)} />
      <PageMetierVue p={p} />
    </>
  );
}
