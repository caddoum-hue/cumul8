"use client";
import { useState } from "react";

type Jour = { d: string; passages: number; clients: number };
const jour = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", o);

/** Passages par jour (barres). Le détail du jour touché ou survolé s'affiche au-dessus ; le tableau équivalent est sous le graphique. */
export function GraphiqueActivite({ serie }: { serie: Jour[] }) {
  const [i, setI] = useState<number | null>(null);
  const max = Math.max(...serie.map((x) => x.passages), 1);
  const haut = max <= 4 ? 4 : max <= 10 ? 10 : Math.ceil(max / 10) * 10;
  const total = serie.reduce((s, x) => s + x.passages, 0), nouveaux = serie.reduce((s, x) => s + x.clients, 0);
  const x = i === null ? null : serie[i];
  return (
    <div className="g-graph">
      <p className="g-graph-lu" aria-live="polite">
        <b>{x ? x.passages : total}</b> passage{(x ? x.passages : total) > 1 ? "s" : ""}
        <span>{x ? `${jour(x.d, { weekday: "long", day: "numeric", month: "long" })}, ${x.clients} nouveau${x.clients > 1 ? "x" : ""} client${x.clients > 1 ? "s" : ""}` : `en 30 jours, ${nouveaux} nouveau${nouveaux > 1 ? "x" : ""} client${nouveaux > 1 ? "s" : ""}`}</span>
      </p>
      <div className="g-graph-zone" onPointerLeave={() => setI(null)}>
        {[haut, haut / 2, 0].map((v) => <span key={v} className="g-graph-axe" style={{ bottom: `${(v / haut) * 100}%` }}><em>{v}</em></span>)}
        <div className="g-graph-barres">
          {serie.map((j, k) => (
            <button key={j.d} type="button" tabIndex={-1} className={i === k ? "actif" : ""} onPointerEnter={() => setI(k)} onClick={() => setI(k)}
              aria-label={`${jour(j.d, { day: "numeric", month: "long" })} : ${j.passages} passages`}><i style={{ height: `${(j.passages / haut) * 100}%` }} /></button>
          ))}
        </div>
      </div>
      <div className="g-graph-dates"><span>{jour(serie[0].d, { day: "numeric", month: "short" })}</span><span>{jour(serie[Math.floor(serie.length / 2)].d, { day: "numeric", month: "short" })}</span><span>Aujourd’hui</span></div>
      <details className="g-details"><summary>Voir en tableau</summary>
        <div className="table-defile"><table><thead><tr><th>Jour</th><th>Passages</th><th>Nouveaux clients</th></tr></thead>
          <tbody>{[...serie].reverse().filter((j) => j.passages || j.clients).map((j) => <tr key={j.d}><td>{jour(j.d, { weekday: "short", day: "numeric", month: "short" })}</td><td>{j.passages}</td><td>{j.clients}</td></tr>)}</tbody></table></div>
      </details>
    </div>
  );
}
