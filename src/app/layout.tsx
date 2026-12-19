import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "./globals.css";
import { SITE_URL } from "@/lib/env";
import { Mesure } from "@/components/Mesure";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Cumul8 · Carte de fidélité à tampons sur téléphone", template: "%s · Cumul8" },
  description: "Carte de fidélité à tampons sur téléphone pour les commerces indépendants. Sans application à installer.",
};

export const viewport: Viewport = { themeColor: "#FBF8F3", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body>{children}<Mesure /></body>
    </html>
  );
}
