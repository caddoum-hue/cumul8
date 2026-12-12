import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/manager", "/admin", "/sales", "/e/", "/carte", "/invitation", "/compte", "/auth", "/connexion", "/inscription", "/mot-de-passe-oublie"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
