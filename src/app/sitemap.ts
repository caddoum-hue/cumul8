import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";
import { LIENS_METIER } from "@/lib/pages-metier";
import { CONSEILS } from "@/lib/vitrine/conseils";

// Plan du site public uniquement. Pages privées et cartes exclues.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
    ...["/fonctionnalites", "/tarifs", "/guide", "/demo", "/contact", ...LIENS_METIER.map((l) => l.href), "/toulouse", "/conseils", ...CONSEILS.map((c) => `/conseils/${c.slug}`)].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...["/cgv", "/mentions-legales", "/confidentialite"].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
