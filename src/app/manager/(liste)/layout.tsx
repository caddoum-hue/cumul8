import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Ico } from "@/components/espace/Ico";
import { signOut } from "@/app/(auth)/actions";

/** Écrans hors établissement : choix du commerce, création du premier commerce. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="g-simple">
      <header className="g-haut-simple">
        <Link href="/manager" aria-label="Cumul8, mes établissements"><Logo variant="clair" /></Link>
        <form action={signOut}><button className="g-lien-clair"><Ico n="sortie" size={18} /> Déconnexion</button></form>
      </header>
      <main className="espace-page g-page">{children}</main>
    </div>
  );
}
