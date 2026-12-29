import "@/app/manager/espace.css";
import "./controle.css";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Ico } from "@/components/espace/Ico";
import { signOut } from "@/app/(auth)/actions";
import { accesPlateforme } from "@/lib/plateforme";
import { LateralControle, MobileControle } from "./Navigation";

/** Cadre du centre de contrôle : les grands menus restent visibles sur Prospection, Suivi, Commerciaux, Acquisition et Admin. */
export function CadreControle({ children, onglets, className = "" }: { children: React.ReactNode; onglets?: React.ReactNode; className?: string }) {
  const quitter = <form action={signOut}><button className="g-nav-lien"><Ico n="sortie" /><span>Déconnexion</span></button></form>;
  return (
    <div className="g-cadre ctl">
      <LateralControle quitter={quitter} />
      <div className="g-corps">
        <header className="g-haut no-print"><Link href="/controle" aria-label="Cumul8, centre de contrôle"><Logo variant="clair" /></Link></header>
        <main className={`espace-page g-page ${className}`.trim()}>{onglets}{children}</main>
      </div>
      <MobileControle quitter={quitter} />
    </div>
  );
}

/** Écrans réservés à l'administrateur. Avant la vérification en deux étapes, aucun menu ne s'affiche. */
export async function CadreAdmin({ children }: { children: React.ReactNode }) {
  const { acces } = await accesPlateforme();
  if (acces.admin) return <CadreControle>{children}</CadreControle>;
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
