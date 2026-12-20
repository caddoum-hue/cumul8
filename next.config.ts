import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

// Anciennes adresses ou adresses devinables du site vitrine → nouvelles pages (redirections permanentes).
const redirections = [
  { source: "/guides", destination: "/guide" },
  { source: "/tarif", destination: "/tarifs" },
  { source: "/prix", destination: "/tarifs" },
  { source: "/simulateur", destination: "/" },
  { source: "/apercu", destination: "/contact#apercu" },
  { source: "/rendez-vous", destination: "/contact" },
];

// Pages privées, cartes et démos commerciales : jamais en cache public, jamais indexées.
const privatePaths = ["/manager/:path*", "/admin", "/sales", "/sales/:path*", "/demo/:token", "/demo/:token/:path*", "/e/:slug/carte", "/e/:slug/recuperer", "/carte", "/invitation", "/compte/:path*"];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return redirections.map((r) => ({ ...r, permanent: true }));
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...privatePaths.map((source) => ({
        source,
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      })),
    ];
  },
};

export default nextConfig;
