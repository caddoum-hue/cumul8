import Link from "next/link";
import { CANAUX, ETAPES_COMPTE, ETAPES_SITE, NOM_CANAL, NOM_ETAPE_SITE, type Canal } from "@/lib/mesure";

type Site = { canal: Canal; event: string; n: number };
type Compte = Record<string, number> & { canal: string; codes: Record<string, number> };
export type Acquisition = { depuis: string; site: Site[]; comptes: Compte[] } | null;

export const PERIODES = [7, 30, 90, 365] as const;
const nomCanal = (c: string) => (c === "non_renseigne" ? "Non renseigné" : NOM_CANAL[c as Canal] ?? c);
const pct = (a: number, b: number) => (b > 0 ? ` (${Math.round((a / b) * 100)} %)` : "");

// Tableau de bord des sources d'acquisition. Uniquement des chiffres réels, à partir de la mise en service.
export function AcquisitionSection({ data, jours, erreur }: { data: Acquisition; jours: number; erreur: boolean }) {
  const periodes = (
    <div className="row" style={{ gap: 6, marginBottom: 10 }}>
      {PERIODES.map((p) => (
        <Link key={p} href={`/admin?jours=${p}#acquisition`} className={p === jours ? "btn" : "btn secondaire"}
          style={{ minHeight: 32, padding: "2px 10px" }}>{p === 365 ? "1 an" : `${p} jours`}</Link>
      ))}
    </div>
  );
  if (erreur || !data) {
    return <section className="card" id="acquisition"><h2>Sources d’acquisition</h2>
      <p className="alert info">Mesure pas encore active : la migration « acquisition » doit être appliquée en base.</p></section>;
  }
  const site = new Map(data.site.map((s) => [`${s.canal}:${s.event}`, s.n]));
  const canauxSite = CANAUX.filter((c) => ETAPES_SITE.some((e) => site.has(`${c}:${e}`)));
  const total = (e: string) => data.site.filter((s) => s.event === e).reduce((t, s) => t + s.n, 0);
  return (
    <section className="card" id="acquisition">
      <h2>Sources d’acquisition</h2>
      {periodes}
      <h3>Site (comptage anonyme, sans cookie)</h3>
      {canauxSite.length === 0 ? <p className="muted">Aucune visite comptée sur la période.</p> : (
        <div className="table-defile"><table>
          <thead><tr><th>Canal</th>{ETAPES_SITE.map((e) => <th key={e}>{NOM_ETAPE_SITE[e]}</th>)}</tr></thead>
          <tbody>
            {canauxSite.map((c) => {
              const v = site.get(`${c}:visite`) ?? 0;
              return <tr key={c}><td>{NOM_CANAL[c]}</td>{ETAPES_SITE.map((e) => {
                const n = site.get(`${c}:${e}`) ?? 0;
                return <td key={e}>{n}{e !== "visite" && <span className="small muted">{pct(n, v)}</span>}</td>;
              })}</tr>;
            })}
            <tr><td><strong>Total</strong></td>{ETAPES_SITE.map((e) => <td key={e}><strong>{total(e)}</strong></td>)}</tr>
          </tbody>
        </table></div>
      )}
      <h3>Comptes gérants inscrits sur la période et étapes franchies</h3>
      {data.comptes.length === 0 ? <p className="muted">Aucun compte gérant créé sur la période.</p> : (
        <div className="table-defile"><table>
          <thead><tr><th>Canal déclaré</th>{ETAPES_COMPTE.map(([k, l]) => <th key={k}>{l}</th>)}<th>Codes</th></tr></thead>
          <tbody>{data.comptes.sort((a, b) => b.comptes - a.comptes).map((r) => (
            <tr key={r.canal}><td>{nomCanal(r.canal)}</td>
              {ETAPES_COMPTE.map(([k]) => <td key={k}>{r[k] ?? 0}{k !== "comptes" && <span className="small muted">{pct(r[k] ?? 0, r.comptes)}</span>}</td>)}
              <td className="small">{Object.entries(r.codes ?? {}).map(([c, n]) => `${c} : ${n}`).join(", ") || "–"}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="small muted">Visites : une par onglet, page d’accueil seulement. Canal du site : lien suivi (UTM) sinon site d’origine. Canal des comptes : réponse du gérant à « Comment avez-vous connu Cumul8 ? », pré-remplie par le lien suivi. Hors administrateurs, commerciaux, employés invités et démos. Payant = au moins une facture Stripe encaissée.</p>
    </section>
  );
}
