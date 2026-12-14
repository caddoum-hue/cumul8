import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

// Plan du site public uniquement. Pages privées et cartes exclues.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
    ...["/cgv", "/mentions-legales", "/confidentialite"].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
