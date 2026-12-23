"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Bandeau } from "@/lib/essai";
import { Ico } from "./Ico";

/** Bandeau d'essai. Jamais sur le scanner ni sur la page Abonnement ; ailleurs, seulement à l'approche de la fin. */
export function BandeauEssai({ b, base, total }: { b: Bandeau; base: string; total: number }) {
  const path = usePathname() ?? "";
  const accueil = path === base;
  if (path.startsWith(`${base}/scan`) || path.startsWith(`${base}/abonnement`) || (!accueil && !b.partout)) return null;
  const fini = ["termine", "resilie", "impaye"].includes(b.phase);
  const part = Math.min(1, Math.max(0.03, b.jours / total));
  return (
    <section className={`g-essai no-print ${b.phase}${accueil ? "" : " mince"}`} aria-label="Votre essai gratuit" data-testid="bandeau-essai" data-phase={b.phase}>
      {accueil && (fini
        ? <span className="g-essai-rond pause"><Ico n="calendrier" size={24} /></span>
        : <span className="g-essai-rond" style={{ ["--part" as string]: `${part * 360}deg` }} aria-hidden="true"><b>{b.jours}</b><small>jour{b.jours > 1 ? "s" : ""}</small></span>)}
      <div className="g-essai-txt"><strong>{b.titre}</strong>{accueil && <p>{b.texte}</p>}</div>
      <Link className={`btn compact${b.phase === "debut" ? " secondaire" : ""}`} href={`${base}/abonnement`}>{b.bouton}</Link>
    </section>
  );
}
