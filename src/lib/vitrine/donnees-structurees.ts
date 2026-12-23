import { SITE_URL } from "@/lib/env";
import { RESEAUX } from "@/lib/reseaux";
import { EDITEUR } from "@/lib/legal";
import type { Conseil } from "./conseils";

// Données schema.org : elles aident Google à relier le nom « Cumul8 », le site et les comptes officiels.
// Aucune note ni avis (il n'y en a pas), aucune information personnelle de l'éditeur.
export const MARQUE = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization", "@id": `${SITE_URL}/#marque`, name: "Cumul8", url: `${SITE_URL}/`,
      logo: `${SITE_URL}/marque/icone.png`, email: EDITEUR.email,
      description: "Carte de fidélité digitale à tampons pour les commerces indépendants, sans application à télécharger.",
      address: { "@type": "PostalAddress", addressLocality: "Toulouse", addressCountry: "FR" },
      areaServed: "FR", sameAs: RESEAUX.map((r) => r.url),
    },
    {
      "@type": "WebSite", "@id": `${SITE_URL}/#site`, name: "Cumul8", alternateName: "Cumul8, carte de fidélité digitale",
      url: `${SITE_URL}/`, inLanguage: "fr-FR", publisher: { "@id": `${SITE_URL}/#marque` },
    },
  ],
};

export const filAriane = (nom: string, chemin: string) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Cumul8", item: `${SITE_URL}/` },
    { "@type": "ListItem", position: 2, name: nom, item: `${SITE_URL}${chemin}` },
  ],
});

export const article = (c: Conseil) => ({
  "@context": "https://schema.org", "@type": "Article", headline: c.titre, description: c.description, inLanguage: "fr-FR",
  datePublished: c.publie, mainEntityOfPage: `${SITE_URL}/conseils/${c.slug}`, image: `${SITE_URL}/marque/icone.png`,
  author: { "@type": "Organization", name: "Cumul8", url: `${SITE_URL}/` }, publisher: { "@type": "Organization", name: "Cumul8", url: `${SITE_URL}/` },
});
