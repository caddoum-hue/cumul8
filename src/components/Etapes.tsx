import Link from "next/link";
import type { Etape } from "@/lib/demarrage";

/** « Vos 5 étapes » : ce qui est fait, et la prochaine chose à faire mise en avant. */
export function Etapes({ etapes, activer }: { etapes: Etape[]; activer?: React.ReactNode }) {
  const suivante = etapes.find((e) => !e.faite && e.disponible)?.cle;
  return (
    <section className="card etapes" data-testid="etapes" aria-labelledby="etapes-titre">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 id="etapes-titre" style={{ margin: 0 }}>Vos 5 étapes</h2>
        <span className="tag">{etapes.filter((e) => e.faite).length} sur {etapes.length}</span>
      </div>
      <ol>
        {etapes.map((e) => (
          <li key={e.cle} data-testid={`etape-${e.cle}`} className={e.faite ? "faite" : e.cle === suivante ? "suivante" : undefined}>
            {e.faite ? <span className="pastille" role="img" aria-label="Fait">✓</span> : <span className="pastille" aria-hidden="true">{e.numero}</span>}
            <div>
              <strong>{e.titre}</strong>
              {!e.faite && <p className="small muted">{e.aide}</p>}
              {!e.faite && e.disponible && (e.cle === "activation" ? activer
                : e.lien && <Link className={`btn compact${e.cle === suivante ? "" : " secondaire"}`} href={e.lien}>{e.action}</Link>)}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
