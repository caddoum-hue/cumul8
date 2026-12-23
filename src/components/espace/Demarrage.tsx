import Link from "next/link";
import { ActivateButton } from "@/app/manager/[id]/OwnerWidgets";
import type { Etape } from "@/lib/demarrage";
import { Mascotte } from "@/components/Logo";
import { Ico } from "./Ico";

/** Checklist de démarrage : une étape mise en avant, cochée d'après l'activité réelle. Disparaît au premier tampon. */
export function Demarrage({ estId, etapes }: { estId: string; etapes: Etape[] }) {
  const faites = etapes.filter((e) => e.faite).length;
  const suivante = etapes.find((e) => !e.faite && e.disponible);
  const pct = Math.round((faites / etapes.length) * 100);
  return (
    <section className="card g-dem" data-testid="etapes" aria-labelledby="etapes-titre">
      <div className="g-dem-tete">
        <Mascotte pose="salut" size={84} />
        <div>
          <h2 id="etapes-titre">Votre programme est presque prêt !</h2>
          <p className="muted">{faites} sur {etapes.length} étapes terminées. Elles se cochent toutes seules.</p>
          <div className="g-jauge claire" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progression du démarrage"><i style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
      <ol>
        {etapes.map((e) => {
          const ici = e === suivante;
          return (
            <li key={e.cle} className={e.faite ? "fait" : ici ? "encours" : e.disponible ? "" : "attend"} data-testid={`etape-${e.cle}`} data-faite={e.faite}>
              <span className="g-dem-puce" role={e.faite ? "img" : undefined} aria-label={e.faite ? "Fait" : undefined}>{e.faite && <Ico n="check" size={15} stroke={3} />}</span>
              <div>
                {e.lien && e.disponible ? <Link href={e.lien}>{e.titre}</Link> : <b>{e.titre}</b>}
                {(ici || e.cle === "activation") && !e.faite && <p>{e.aide}</p>}
              </div>
              {/* La personnalisation n'est pas obligatoire : on peut toujours activer sans elle. */}
              {!e.faite && (e.cle === "activation" ? <ActivateButton estId={estId} secondaire={!ici} /> : ici && e.lien && <Link className="btn compact" href={e.lien}>{e.action}</Link>)}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
