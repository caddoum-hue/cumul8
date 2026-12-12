import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

// Plan du site public uniquement. Pages privées et cartes exclues.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 }];
}
