import Link from "next/link";
import { CANAUX, ETAPES_COMPTE, ETAPES_SITE, ETAPES_VARIANTE, NOM_CANAL, NOM_ETAPE_SITE, NOM_ETAPE_VARIANTE, TEST_ACCROCHE, type Canal } from "@/lib/mesure";
import { VISITES_MIN, comparer } from "@/lib/abtest";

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
        <Link key={p} href={`/controle/acquisition?jours=${p}#acquisition`} className={p === jours ? "btn" : "btn secondaire"}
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

type LigneVariante = { test: string; variant: "a" | "b"; event: string; n: number; depuis: string };

const VERDICT = {
  trop_tot: `Trop tôt pour conclure (${VISITES_MIN} visites minimum par variante)`,
  b_meilleure: "B fait mieux (écart significatif à 95 %)",
  a_meilleure: "A fait mieux (écart significatif à 95 %)",
  pas_de_difference: "Pas de différence démontrée",
} as const;

/** Test A/B de la première section : comptes anonymes par variante, taux rapportés aux visites. */
export function VariantesSection({ rows, erreur }: { rows: LigneVariante[] | null; erreur: boolean }) {
  if (erreur || !rows) {
    return <section className="card" id="variantes"><h2>Test de l’accroche (A/B)</h2>
      <p className="alert info">Mesure pas encore active : la migration « ab_test » doit être appliquée en base.</p></section>;
  }
  const lignes = rows.filter((r) => r.test === TEST_ACCROCHE.id);
  const n = (v: "a" | "b", e: string) => lignes.find((r) => r.variant === v && r.event === e)?.n ?? 0;
  const vA = n("a", "visite"), vB = n("b", "visite");
  const cible = comparer(n("a", "demande_demo"), vA, n("b", "demande_demo"), vB);
  const clic = comparer(n("a", "cta_apercu") + n("a", "cta_essai"), vA, n("b", "cta_apercu") + n("b", "cta_essai"), vB);
  const pc = (x: number) => `${x.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
  return (
    <section className="card" id="variantes">
      <h2>Test de l’accroche (A/B)</h2>
      <p className="small muted">A : « La carte de fidélité qui fait revenir vos habitués. » · B : « Vos clients sont déjà venus. Donnez-leur une raison de revenir. »
        {TEST_ACCROCHE.actif ? " Test en cours, moitié-moitié au hasard (forçable par ?v=a ou ?v=b dans un lien)." : " Test arrêté : seule A s’affiche."}</p>
      {vA + vB === 0 ? <p className="muted">Aucune visite comptée sur la période.</p> : (
        <>
          <div className="table-defile"><table>
            <thead><tr><th>Étape</th><th>A</th><th>B</th></tr></thead>
            <tbody>{ETAPES_VARIANTE.map((e) => (
              <tr key={e}><td>{NOM_ETAPE_VARIANTE[e]}</td>
                {(["a", "b"] as const).map((v) => {
                  const x = n(v, e), vis = v === "a" ? vA : vB;
                  return <td key={v}>{x}{e !== "visite" && vis > 0 && <span className="small muted"> ({pc((x / vis) * 100)})</span>}</td>;
                })}
              </tr>
            ))}</tbody>
          </table></div>
          <p><strong>Demandes envoyées / visites :</strong> A {pc(cible.tauxA)}, B {pc(cible.tauxB)}. {VERDICT[cible.verdict]}.</p>
          <p><strong>Clics sur les boutons du haut / visites :</strong> A {pc(clic.tauxA)}, B {pc(clic.tauxB)}. {VERDICT[clic.verdict]}.</p>
        </>
      )}
      <p className="small muted">Une visite par onglet, page d’accueil seulement, sans cookie. Critère de décision : demandes envoyées (aperçu ou démo) rapportées aux visites.</p>
    </section>
  );
}
