import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_URL } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Cumul8 · Carte de fidélité à tampons sur téléphone", template: "%s · Cumul8" },
  description: "Carte de fidélité à tampons sur téléphone pour les commerces indépendants de Toulouse. Sans application à installer.",
};

export const viewport: Viewport = { themeColor: "#0B1B3F", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
