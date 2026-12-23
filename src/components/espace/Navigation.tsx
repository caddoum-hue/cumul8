"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Logo } from "@/components/Logo";
import { Ico, type NomIco } from "./Ico";

type Etab = { base: string; nom: string; ville: string | null; couleur: string };
type Essai = { jours: number; total: number; fini: boolean; presse: boolean } | null;
type Lien = { chemin: string; label: string; court?: string; ico: NomIco; aussi?: string };

const ACCUEIL: Lien = { chemin: "", label: "Tableau de bord", court: "Accueil", ico: "accueil" };
const CLIENTS: Lien = { chemin: "/clients", label: "Mes clients", court: "Clients", ico: "clients" };
const CAMPAGNES: Lien = { chemin: "/campagnes", label: "Campagnes et relances", court: "Messages", ico: "campagnes" };
const FIDELITE: Lien[] = [
  { chemin: "/carte", label: "Ma carte", ico: "carte" }, CLIENTS,
  { chemin: "/recompenses", label: "Récompenses", ico: "cadeau" }, CAMPAGNES,
];
const PILOTAGE: Lien[] = [
  { chemin: "/statistiques", label: "Statistiques", ico: "stats" },
  { chemin: "/affiche", label: "Affiches et QR code", ico: "affiche" },
  { chemin: "/equipe", label: "Mon équipe", ico: "equipe", aussi: "/comptoir" },
];
const COMPTE: Lien[] = [
  { chemin: "/abonnement", label: "Abonnement", ico: "abonnement" },
  { chemin: "/parametres", label: "Paramètres", ico: "reglages" },
  { chemin: "/aide", label: "Aide et guides", ico: "aide" },
];

function useActif(base: string) {
  const path = usePathname() ?? "";
  return (l: Lien) => {
    const h = base + l.chemin;
    return l.chemin === "" ? path === base : path === h || path.startsWith(`${h}/`) || Boolean(l.aussi && path.startsWith(base + l.aussi));
  };
}

const Avatar = ({ e }: { e: Etab }) => <span className="g-avatar" style={{ background: e.couleur }} aria-hidden="true">{e.nom.trim().charAt(0).toUpperCase()}</span>;
const texteEssai = (e: NonNullable<Essai>) => (e.fini ? "Tampons en pause" : e.jours === 0 ? "Dernier jour d’essai" : `${e.jours} jour${e.jours > 1 ? "s" : ""} d’essai`);

export function BarreLaterale({ etab, essai, quitter }: { etab: Etab; essai: Essai; quitter: React.ReactNode }) {
  const actif = useActif(etab.base);
  const lien = (l: Lien) => (
    <Link key={l.chemin} className="g-nav-lien" href={etab.base + l.chemin} aria-current={actif(l) ? "page" : undefined}><Ico n={l.ico} /><span>{l.label}</span></Link>
  );
  return (
    <aside className="g-lat no-print">
      <Link href={etab.base} className="g-lat-logo" aria-label="Cumul8, tableau de bord"><Logo variant="clair" /></Link>
      <Link href="/manager?liste=1" className="g-etab" title="Changer d’établissement">
        <Avatar e={etab} /><span><b>{etab.nom}</b><small>{etab.ville || "Mes établissements"}</small></span><Ico n="chevron" size={16} />
      </Link>
      <Link href={`${etab.base}/scan`} className="g-scan-lat"><Ico n="scanner" size={22} stroke={2} />Scanner</Link>
      <nav aria-label="Espace commerçant">
        {lien(ACCUEIL)}
        <p>Fidélité</p>{FIDELITE.map(lien)}
        <p>Pilotage</p>{PILOTAGE.map(lien)}
        <p>Compte</p>{COMPTE.map(lien)}
      </nav>
      <div className="g-lat-bas">
        {essai && (
          <Link href={`${etab.base}/abonnement`} className={`g-lat-essai${essai.presse ? " presse" : ""}`}>
            <b>{texteEssai(essai)}</b>
            {!essai.fini && <span className="g-jauge"><i style={{ width: `${Math.min(100, Math.max(4, (1 - essai.jours / essai.total) * 100))}%` }} /></span>}
            <small>Voir l’abonnement</small>
          </Link>
        )}
        {quitter}
      </div>
    </aside>
  );
}

export function HautMobile({ etab, essai }: { etab: Etab; essai: Essai }) {
  return (
    <header className="g-haut no-print">
      <Link href="/manager?liste=1" className="g-etab"><Avatar e={etab} /><b>{etab.nom}</b></Link>
      {essai && <Link href={`${etab.base}/abonnement`} className={`g-pastille-essai${essai.presse ? " presse" : ""}`}>{texteEssai(essai)}</Link>}
    </header>
  );
}

/** Barre du bas, pensée pour la caisse : le scanner au centre, à portée de pouce, sur tous les écrans. */
export function BarreMobile({ etab, quitter }: { etab: Etab; quitter: React.ReactNode }) {
  const actif = useActif(etab.base);
  const path = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const autres = [FIDELITE[0], FIDELITE[2], ...PILOTAGE, ...COMPTE];
  useEffect(() => { ref.current?.close(); }, [path]);
  const onglet = (l: Lien) => <Link key={l.chemin} href={etab.base + l.chemin} aria-current={actif(l) ? "page" : undefined}><Ico n={l.ico} size={23} /><span>{l.court}</span></Link>;
  return (
    <>
      <nav className="g-bas no-print" aria-label="Navigation principale">
        {onglet(ACCUEIL)}{onglet(CLIENTS)}
        <Link href={`${etab.base}/scan`} className="g-bas-scan" aria-current={path === `${etab.base}/scan` ? "page" : undefined}><i><Ico n="scanner" size={28} stroke={2} /></i><span>Scanner</span></Link>
        {onglet(CAMPAGNES)}
        <button type="button" aria-haspopup="dialog" className={autres.some(actif) ? "actif" : ""} onClick={() => ref.current?.showModal()}><Ico n="plus" size={23} /><span>Plus</span></button>
      </nav>
      <dialog ref={ref} className="g-tiroir no-print" aria-label="Toutes les rubriques" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="g-tiroir-in">
          <div className="g-tiroir-tete"><b>Toutes les rubriques</b><button type="button" aria-label="Fermer" onClick={() => ref.current?.close()}><Ico n="fermer" /></button></div>
          <div className="g-tiroir-grille">
            {autres.map((l) => (
              <Link key={l.chemin} href={etab.base + l.chemin} aria-current={actif(l) ? "page" : undefined} onClick={() => ref.current?.close()}><span className="g-pic"><Ico n={l.ico} /></span>{l.label}</Link>
            ))}
          </div>
          <div className="g-tiroir-bas"><Link className="g-nav-lien" href="/manager?liste=1"><Ico n="boutique" /><span>Mes établissements</span></Link>{quitter}</div>
        </div>
      </dialog>
    </>
  );
}
