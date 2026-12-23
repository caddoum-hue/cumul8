import Link from "next/link";
import { Mascotte } from "@/components/Logo";
import { Ico, type NomIco } from "./Ico";

/** Titre de page : une ligne d'explication, et au plus une ou deux actions. */
export function Entete({ titre, sous, children }: { titre: React.ReactNode; sous?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="g-entete no-print">
      <div><h1>{titre}</h1>{sous && <p>{sous}</p>}</div>
      {children && <div className="g-entete-actions">{children}</div>}
    </div>
  );
}

/** État vide : dit quoi faire ensuite, jamais seulement « rien ». */
export function EtatVide({ titre, texte, pose = "salut", lien, bouton }: { titre: string; texte: string; pose?: "salut" | "fete" | "dodo"; lien?: string; bouton?: string }) {
  return (
    <div className="g-vide">
      <Mascotte pose={pose} size={112} />
      <strong>{titre}</strong>
      <p>{texte}</p>
      {lien && bouton && <Link className="btn compact" href={lien}>{bouton}</Link>}
    </div>
  );
}

export function Tuile({ ico, label, valeur, detail, tendance, testId }: {
  ico: NomIco; label: string; valeur: React.ReactNode; detail?: React.ReactNode; tendance?: { sens: "haut" | "bas" | "egal"; texte: string } | null; testId?: string;
}) {
  return (
    <div className="g-tuile">
      <div className="g-tuile-tete"><span className="g-pic"><Ico n={ico} size={18} /></span>{label}</div>
      <div className="g-tuile-val" data-testid={testId}>{valeur}</div>
      <div className="g-tuile-bas">
        {tendance && <span className={`g-tend ${tendance.sens}`}>{tendance.sens === "haut" ? "↑" : tendance.sens === "bas" ? "↓" : "="} {tendance.texte}</span>}
        {detail && <span>{detail}</span>}
      </div>
    </div>
  );
}

/** Sous-onglets d'une rubrique (liens, donc partageables et compatibles avec le bouton retour). */
export function SousOnglets({ label, items }: { label: string; items: { href: string; label: string; actif: boolean; testId?: string }[] }) {
  return (
    <nav className="g-sous" aria-label={label}>
      {items.map((o) => <Link key={o.href} href={o.href} aria-current={o.actif ? "page" : undefined} data-testid={o.testId}>{o.label}</Link>)}
    </nav>
  );
}
