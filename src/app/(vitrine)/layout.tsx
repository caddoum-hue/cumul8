import type { Viewport } from "next";
import "./vitrine.css";
import { Entete } from "@/components/vitrine/Entete";
import { Pied } from "@/components/vitrine/Pied";

export const viewport: Viewport = { themeColor: "#061129", width: "device-width", initialScale: 1 };

// Site vitrine : même en-tête et même pied de page sur toutes les pages commerciales.
export default function VitrineLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="vt">
      <a href="#contenu" className="v-saut">Aller au contenu</a>
      <Entete />
      <main id="contenu">{children}</main>
      <Pied />
    </div>
  );
}
