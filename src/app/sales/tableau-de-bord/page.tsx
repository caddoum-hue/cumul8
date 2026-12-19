import Link from "next/link";
import { STAGES, channelLabel, lostLabel, pct, sectorLabel } from "@/lib/crm";
import { requireSales } from "../access";
import { CommissionRules, type Rule } from "./CommissionRules";

type Funnel = { total: number; contacted: number; replied: number; interested: number; mockup_sent: number; demo_done: number; trial: number; first_stamp: number; active_j7: number; paid: number; lost: number; opted_out: number };
type Row = Funnel & { key: string | null; email?: string | null; overdue?: number };
type Dash = {
  funnel: Funnel; by_stage: Record<string, number>; by_channel: Row[]; by_sector: Row[]; by_variant: Row[]; by_sales: Row[] | null;
  lost_reasons: Record<string, number>; mrr_cents: number; linked: number; platform_mrr_cents: number | null; tests: number;
  tasks_overdue: number; tasks_today: number; interactions_7d: number; by_potential: Record<string, number>;
};
type Commission = { prospect_id: string; business_name: string; channel: string; rule_label: string; paid_at: string; amount_cents: number };
const eur = (c: number) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const EMPTY: Funnel = { total: 0, contacted: 0, replied: 0, interested: 0, mockup_sent: 0, demo_done: 0, trial: 0, first_stamp: 0, active_j7: 0, paid: 0, lost: 0, opted_out: 0 };

function FunnelTable({ rows, label, name }: { rows: Row[]; label: (k: string | null) => string; name: string }) {
  return (
    <div className="table-scroll"><table>
      <thead><tr><th>{name}</th><th>Prospects</th><th>Contactés</th><th>Réponse</th><th>Démo réalisée</th><th>Essai</th><th>Actif J+7</th><th>Payant</th><th>Perdus</th></tr></thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={9} className="muted">Aucune donnée pour l’instant.</td></tr>}
        {rows.map((c) => (
          <tr key={c.key ?? "-"}><td>{label(c.key)}{c.email !== undefined && <span className="small muted"> {c.overdue ? `· ${c.overdue} relance(s) en retard` : ""}</span>}</td><td>{c.total}</td><td>{c.contacted}</td>
            <td>{c.replied} <span className="small muted">{pct(c.replied, c.contacted)}</span></td>
            <td>{c.demo_done} <span className="small muted">{pct(c.demo_done, c.contacted)}</span></td>
            <td>{c.trial} <span className="small muted">{pct(c.trial, c.contacted)}</span></td>
            <td>{c.active_j7}</td>
            <td>{c.paid} <span className="small muted">{pct(c.paid, c.contacted)}</span></td>
            <td>{c.lost}</td></tr>
        ))}
      </tbody>
    </table></div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ commercial?: string; tests?: string }> }) {
  const { sb, isAdmin } = await requireSales("/sales/tableau-de-bord");
  const { commercial, tests } = await searchParams;
  const withTests = tests === "1";
  const scope = isAdmin && commercial && /^[0-9a-f-]{36}$/.test(commercial) ? commercial : null;
  await sb.rpc("sales_sync_linked");
  const [{ data: d }, { data: com }, { data: rules }, sales] = await Promise.all([
    sb.rpc("sales_dashboard", { p_user: scope, p_include_tests: withTests }),
    sb.rpc("sales_commissions", { p_user: scope }),
    sb.from("commission_rules").select("*").order("created_at", { ascending: false }),
    isAdmin ? sb.rpc("admin_list_sales") : Promise.resolve({ data: [] }),
  ]);
  const dash = (d ?? { funnel: EMPTY, by_stage: {}, by_channel: [], by_sector: [], by_variant: [], by_sales: null, lost_reasons: {}, mrr_cents: 0, linked: 0, platform_mrr_cents: null, tests: 0, tasks_overdue: 0, tasks_today: 0, interactions_7d: 0, by_potential: {} }) as Dash;
  const f = dash.funnel;
  const commissions = (com ?? []) as Commission[];
  const qs = (extra: Record<string, string>) => `?${new URLSearchParams({ ...(scope ? { commercial: scope } : {}), ...(withTests ? { tests: "1" } : {}), ...extra })}`;
  return (
    <>
      <div className="entete">
        <h1>Tableau de bord</h1>
        <form method="get" className="row">
          {isAdmin && <>
            <label htmlFor="tb-c" className="small" style={{ margin: 0 }}>Périmètre</label>
            <select id="tb-c" name="commercial" defaultValue={scope ?? ""} style={{ width: "auto", padding: "6px 10px" }}>
              <option value="">Toute l’équipe</option>
              {((sales.data ?? []) as { user_id: string; email: string }[]).map((s) => <option key={s.user_id} value={s.user_id}>{s.email}</option>)}
            </select>
          </>}
          <label className="small" style={{ margin: 0, display: "flex", gap: 6, alignItems: "center", fontWeight: 400 }}>
            <input type="checkbox" name="tests" value="1" defaultChecked={withTests} style={{ width: "auto" }} /> Inclure les tests
          </label>
          <button className="btn secondaire compact-btn">Voir</button>
        </form>
      </div>
      <p className="small muted">
        {withTests ? <strong>Tests inclus : ces chiffres ne sont pas les vraies statistiques.</strong> : <>
          Vraies statistiques : {dash.tests} prospect{dash.tests > 1 ? "s" : ""} de test exclu{dash.tests > 1 ? "s" : ""}
          {dash.tests > 0 && <> (<Link href={qs({ tests: "1" })}>voir avec</Link>)</>}.</>}
        {" "}Taux calculés sur les prospects contactés. « Essai », « Premier tampon », « Actif J+7 » et « Payant » sont mesurés sur les comptes commerçants liés ({dash.linked} lié{dash.linked > 1 ? "s" : ""}).
      </p>

      <div className="kpis">
        <div className="kpi"><span className="small muted">Prospects</span><div className="val">{f.total}</div><span className="small muted">{f.contacted} contactés</span></div>
        <div className="kpi"><span className="small muted">Taux de réponse</span><div className="val">{pct(f.replied, f.contacted)}</div><span className="small muted">{f.replied} réponses</span></div>
        <div className="kpi"><span className="small muted">Taux de démonstration</span><div className="val">{pct(f.demo_done, f.contacted)}</div><span className="small muted">{f.demo_done} démos réalisées</span></div>
        <div className="kpi"><span className="small muted">Taux d’activation</span><div className="val">{pct(f.trial, f.contacted)}</div><span className="small muted">{f.trial} essais · {f.active_j7} actifs J+7</span></div>
        <div className="kpi"><span className="small muted">Conversion payante</span><div className="val">{pct(f.paid, f.contacted)}</div><span className="small muted">{f.paid} clients · {pct(f.paid, f.trial)} des essais</span></div>
        <div className="kpi"><span className="small muted">MRR réel (prospects liés)</span><div className="val">{eur(dash.mrr_cents)}</div>
          {dash.platform_mrr_cents != null && <span className="small muted">Plateforme : {eur(dash.platform_mrr_cents)}</span>}</div>
        <div className="kpi"><span className="small muted">Relances</span><div className="val" style={{ color: dash.tasks_overdue ? "var(--err)" : undefined }}>{dash.tasks_overdue}</div><span className="small muted">en retard · {dash.tasks_today} aujourd’hui</span></div>
        <div className="kpi"><span className="small muted">Échanges (7 j)</span><div className="val">{dash.interactions_7d}</div></div>
      </div>

      <section className="card">
        <h2>Parcours</h2>
        <div className="stat-ligne">{STAGES.map(([k, l]) => <span key={k}>{l} : <strong>{dash.by_stage[k] ?? 0}</strong></span>)}</div>
        <p className="small muted">Un prospect compte à chaque étape qu’il a atteinte, même s’il est perdu ensuite. MRR : 19,90 € par abonnement mensuel, 199 €/12 par abonnement annuel, abonnements Stripe actifs uniquement, comptes de démonstration exclus.</p>
      </section>

      <section className="card"><h2>Par canal</h2><FunnelTable rows={dash.by_channel} label={(k) => channelLabel(k ?? "")} name="Canal" /></section>
      <section className="card"><h2>Par métier</h2><FunnelTable rows={dash.by_sector} label={(k) => sectorLabel(k || null) || "Non renseigné"} name="Métier" /></section>
      <section className="card">
        <h2>Par variante de message</h2>
        <p className="small muted">Variante du premier message sortant (codes des modèles, ex. CAF-12). À renseigner en notant l’échange.</p>
        <FunnelTable rows={dash.by_variant} label={(k) => k ?? ""} name="Variante" />
      </section>
      <section className="card">
        <h2>Motifs de refus</h2>
        {Object.keys(dash.lost_reasons).length === 0 ? <p className="muted small">Aucun prospect perdu.</p> :
          <div className="stat-ligne">{Object.entries(dash.lost_reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => <span key={k}>{k === "non_renseigne" ? "Non renseigné" : lostLabel(k)} : <strong>{n}</strong></span>)}</div>}
      </section>

      {dash.by_sales && (
        <section className="card"><h2>Par commercial</h2><FunnelTable rows={dash.by_sales} label={(k) => dash.by_sales!.find((s) => s.key === k)?.email ?? (k ? "Commercial" : "Non attribué")} name="Commercial" /></section>
      )}

      <section className="card">
        <h2>Commissions</h2>
        <p className="small muted">Estimation calculée uniquement à partir des règles validées par Admin, au passage en « Client payant » (abonnement vérifié). Aucune commission sur une démo, un essai gratuit ou un prospect de test. Le versement suit le contrat signé, pas cet écran.</p>
        {commissions.length === 0 ? <p className="muted">Aucune commission estimée.</p> : (
          <div className="table-scroll"><table>
            <thead><tr><th>Commerce</th><th>Canal</th><th>Payant depuis</th><th>Règle</th><th>Montant estimé</th></tr></thead>
            <tbody>{commissions.map((c, i) => (
              <tr key={i}><td>{c.business_name}</td><td>{channelLabel(c.channel)}</td><td>{new Date(c.paid_at).toLocaleDateString("fr-FR")}</td><td className="small">{c.rule_label}</td><td>{eur(c.amount_cents)}</td></tr>))}</tbody>
            <tfoot><tr><th colSpan={4}>Total estimé</th><th>{eur(commissions.reduce((a, c) => a + c.amount_cents, 0))}</th></tr></tfoot>
          </table></div>
        )}
        <CommissionRules rules={(rules ?? []) as Rule[]} isAdmin={isAdmin} />
      </section>
    </>
  );
}
