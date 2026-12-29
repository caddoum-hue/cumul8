"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Logo } from "@/components/Logo";
import { Ico } from "@/components/espace/Ico";
import { ACCUEIL, ACQUISITION, ADMIN, COMMERCIAUX, PILOTER, PROSPECTION, SUIVI, VENDRE, type Menu } from "./menus";

export function LateralControle({ quitter }: { quitter: React.ReactNode }) {
  const path = usePathname() ?? "";
  const lien = (m: Menu) => (
    <Link key={m.cle} className="g-nav-lien" href={m.href} aria-current={m.actif(path) ? "page" : undefined}><Ico n={m.ico} /><span>{m.label}</span></Link>
  );
  return (
    <aside className="g-lat no-print">
      <Link href="/controle" className="g-lat-logo" aria-label="Cumul8, centre de contrôle"><Logo variant="clair" /></Link>
      <nav aria-label="Centre de contrôle">
        {lien(ACCUEIL)}
        <p>Vendre</p>{VENDRE.map(lien)}
        <p>Piloter</p>{PILOTER.map(lien)}
      </nav>
      <div className="g-lat-bas">
        <Link className="g-nav-lien" href="/manager?liste=1"><Ico n="boutique" /><span>Mes établissements</span></Link>
        {quitter}
      </div>
    </aside>
  );
}

export function MobileControle({ quitter }: { quitter: React.ReactNode }) {
  const path = usePathname() ?? "";
  const ref = useRef<HTMLDialogElement>(null);
  const autres = [SUIVI, ACQUISITION];
  useEffect(() => { ref.current?.close(); }, [path]);
  return (
    <>
      <nav className="g-bas ctl-bas no-print" aria-label="Navigation principale">
        {[ACCUEIL, PROSPECTION, COMMERCIAUX, ADMIN].map((m) => (
          <Link key={m.cle} href={m.href} aria-current={m.actif(path) ? "page" : undefined}><Ico n={m.ico} size={23} /><span>{m.court}</span></Link>
        ))}
        <button type="button" aria-haspopup="dialog" className={autres.some((m) => m.actif(path)) ? "actif" : ""} onClick={() => ref.current?.showModal()}><Ico n="plus" size={23} /><span>Plus</span></button>
      </nav>
      <dialog ref={ref} className="g-tiroir no-print" aria-label="Autres menus" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="g-tiroir-in">
          <div className="g-tiroir-tete"><b>Autres menus</b><button type="button" aria-label="Fermer" onClick={() => ref.current?.close()}><Ico n="fermer" /></button></div>
          <div className="g-tiroir-grille">
            {autres.map((m) => <Link key={m.cle} href={m.href} aria-current={m.actif(path) ? "page" : undefined} onClick={() => ref.current?.close()}><span className="g-pic"><Ico n={m.ico} /></span>{m.label}</Link>)}
          </div>
          <div className="g-tiroir-bas"><Link className="g-nav-lien" href="/manager?liste=1"><Ico n="boutique" /><span>Mes établissements</span></Link>{quitter}</div>
        </div>
      </dialog>
    </>
  );
}
