import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Ico } from "@/components/espace/Ico";
import { BandeauEssai } from "@/components/espace/BandeauEssai";
import { BarreLaterale, BarreMobile, HautMobile } from "@/components/espace/Navigation";
import { signOut } from "@/app/(auth)/actions";
import { bandeauEssai } from "@/lib/essai";
import { PRICES } from "@/lib/pricing";
import { chargerMembre, situationEssai } from "./espace";

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user, role, est } = await chargerMembre(id);
  // Ici plutôt que dans la page : la réponse est un vrai 404, avant l'écran d'attente.
  // L'administrateur Cumul8 n'est pas membre, mais il peut modifier une carte (contrôlé en base par la page).
  if (user && !est && !(await sb.rpc("my_platform_access")).data?.admin_flag) notFound();

  // Employé (scanner seul), ou administrateur Cumul8 venu modifier une carte : cadre simple, sans menu du gérant.
  if (role !== "owner" || !est) {
    return (
      <div className="g-simple">
        <header className="g-haut-simple no-print">
          <Link href="/manager" aria-label="Cumul8, mon espace"><Logo variant="clair" /></Link>
          <form action={signOut}><button className="g-lien-clair"><Ico n="sortie" size={18} /> Déconnexion</button></form>
        </header>
        <main className="espace-page g-page">{children}</main>
      </div>
    );
  }

  const s = await situationEssai(id);
  const bandeau = s && bandeauEssai(s);
  const etab = { base: `/manager/${id}`, nom: est.name as string, ville: est.city as string | null, couleur: est.brand_color as string };
  const essai = bandeau ? { jours: bandeau.jours, total: PRICES.trialDays, fini: ["termine", "resilie", "impaye"].includes(bandeau.phase), presse: bandeau.partout } : null;
  const quitter = <form action={signOut}><button className="g-nav-lien"><Ico n="sortie" /><span>Déconnexion</span></button></form>;
  return (
    <div className="g-cadre">
      <BarreLaterale etab={etab} essai={essai} quitter={quitter} />
      <div className="g-corps">
        <HautMobile etab={etab} essai={essai} />
        <main className="espace-page g-page">
          {bandeau && <BandeauEssai b={bandeau} base={etab.base} total={PRICES.trialDays} />}
          {children}
        </main>
      </div>
      <BarreMobile etab={etab} quitter={quitter} />
    </div>
  );
}
