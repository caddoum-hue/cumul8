import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import { SITE_URL } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Cumul8 · Carte de fidélité à tampons sur téléphone", template: "%s · Cumul8" },
  description: "Carte de fidélité à tampons sur téléphone pour les commerces indépendants de Toulouse. Sans application à installer.",
};

export const viewport: Viewport = { themeColor: "#FAF6F0", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
