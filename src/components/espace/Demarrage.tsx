import Link from "next/link";
import { ActivateButton } from "@/app/manager/[id]/OwnerWidgets";
import type { Etape } from "@/lib/demarrage";
import { Mascotte } from "@/components/Logo";
import { Ico } from "./Ico";

/** Checklist de démarrage : une seule étape mise en avant à la fois, cochée d'après l'activité réelle. Disparaît une fois terminée. */
export function Demarrage({ estId, etapes }: { estId: string; etapes: Etape[] }) {
  const faites = etapes.filter((e) => e.fait).length;
  const suivante = etapes.find((e) => !e.fait);
  const pct = Math.round((faites / etapes.length) * 100);
  return (
    <section className="card g-dem" data-testid="demarrage">
      <div className="g-dem-tete">
        <Mascotte pose="salut" size={84} />
        <div>
          <h2>{faites >= etapes.length - 2 ? "Plus que quelques minutes !" : "Votre programme est presque prêt !"}</h2>
          <p className="muted">{faites} étapes sur {etapes.length} terminées. Elles se cochent toutes seules.</p>
          <div className="g-jauge claire" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progression du démarrage"><i style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
      <ol>
        {etapes.map((e) => (
          <li key={e.cle} className={e.fait ? "fait" : e === suivante ? "encours" : ""} data-testid={`etape-${e.cle}`} data-fait={e.fait}>
            <span className="g-dem-puce">{e.fait && <Ico n="check" size={15} stroke={3} />}</span>
            <div>
              {e.lien ? <Link href={e.lien}>{e.titre}</Link> : <b>{e.titre}</b>}
              {e === suivante && <p>{e.aide}</p>}
            </div>
            {e === suivante && (e.cle === "ouvrir" ? <ActivateButton estId={estId} /> : e.lien && <Link className="btn compact" href={e.lien}>{e.bouton}</Link>)}
            {!e.fait && e !== suivante && e.lien && <Ico n="chevron" size={16} />}
          </li>
        ))}
      </ol>
    </section>
  );
}
