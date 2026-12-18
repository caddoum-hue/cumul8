import { CHANNELS, STAGES, channelLabel, pct } from "@/lib/crm";
import { requireSales } from "../access";
import { CommissionRules, type Rule } from "./CommissionRules";

type Funnel = { channel: string; total: number; contacted: number; replied: number; demo_sent: number; trial: number; paid: number; lost: number; opted_out: number };
type BySales = { user_id: string; email: string | null; total: number; contacted: number; demo_sent: number; trial: number; paid: number; overdue: number };
type Dash = { by_stage: Record<string, number>; by_channel: Funnel[]; by_sales: BySales[] | null; tasks_overdue: number; tasks_today: number; interactions_7d: number; by_potential: Record<string, number> };
type Commission = { prospect_id: string; business_name: string; channel: string; rule_label: string; paid_at: string; amount_cents: number };
const eur = (c: number) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export default async function Page({ searchParams }: { searchParams: Promise<{ commercial?: string }> }) {
  const { sb, isAdmin } = await requireSales("/sales/tableau-de-bord");
  const { commercial } = await searchParams;
  const scope = isAdmin && commercial && /^[0-9a-f-]{36}$/.test(commercial) ? commercial : null;
  const [{ data: d }, { data: com }, { data: rules }, sales] = await Promise.all([
    sb.rpc("sales_dashboard", { p_user: scope }),
    sb.rpc("sales_commissions", { p_user: scope }),
    sb.from("commission_rules").select("*").order("created_at", { ascending: false }),
    isAdmin ? sb.rpc("admin_list_sales") : Promise.resolve({ data: [] }),
  ]);
  const dash = (d ?? { by_stage: {}, by_channel: [], by_sales: null, tasks_overdue: 0, tasks_today: 0, interactions_7d: 0, by_potential: {} }) as Dash;
  const total = Object.values(dash.by_stage).reduce((a, b) => a + b, 0);
  const sum = (k: keyof Funnel) => dash.by_channel.reduce((a, c) => a + Number(c[k]), 0);
  const commissions = (com ?? []) as Commission[];
  return (
    <>
      <div className="entete">
        <h1>Tableau de bord</h1>
        {isAdmin && (
          <form method="get" className="row">
            <label htmlFor="tb-c" className="small" style={{ margin: 0 }}>Périmètre</label>
            <select id="tb-c" name="commercial" defaultValue={scope ?? ""} style={{ width: "auto", padding: "6px 10px" }}>
              <option value="">Toute l’équipe</option>
              {((sales.data ?? []) as { user_id: string; email: string }[]).map((s) => <option key={s.user_id} value={s.user_id}>{s.email}</option>)}
            </select>
            <button className="btn secondaire compact-btn">Voir</button>
          </form>
        )}
      </div>
      <p className="small muted">Chiffres réels du CRM, sans estimation. {isAdmin ? (scope ? "Un commercial." : "Toute l’équipe.") : "Vos dossiers uniquement."}</p>
      <div className="kpis">
        <div className="kpi"><span className="small muted">Prospects</span><div className="val">{total}</div></div>
        <div className="kpi"><span className="small muted">Potentiel A en cours</span><div className="val">{dash.by_potential.A ?? 0}</div></div>
        <div className="kpi"><span className="small muted">Échanges (7 j)</span><div className="val">{dash.interactions_7d}</div></div>
        <div className="kpi"><span className="small muted">Relances aujourd’hui</span><div className="val">{dash.tasks_today}</div></div>
        <div className="kpi"><span className="small muted">Relances en retard</span><div className="val" style={{ color: dash.tasks_overdue ? "var(--err)" : undefined }}>{dash.tasks_overdue}</div></div>
        <div className="kpi"><span className="small muted">Essais activés</span><div className="val">{sum("trial")}</div></div>
        <div className="kpi"><span className="small muted">Abonnements payants</span><div className="val">{sum("paid")}</div></div>
      </div>

      <section className="card">
        <h2>Par statut</h2>
        <div className="stat-ligne">{STAGES.map(([k, l]) => <span key={k}>{l} : <strong>{dash.by_stage[k] ?? 0}</strong></span>)}</div>
      </section>

      <section className="card">
        <h2>Conversion par canal</h2>
        <p className="small muted">Un prospect compte à chaque étape qu’il a atteinte, même s’il est ensuite perdu. Taux calculés sur le total du canal.</p>
        <div className="table-scroll"><table>
          <thead><tr><th>Canal</th><th>Prospects</th><th>Contactés</th><th>Réponse</th><th>Démo envoyée</th><th>Essai</th><th>Payant</th><th>Perdus</th><th>Opposés</th></tr></thead>
          <tbody>
            {dash.by_channel.length === 0 && <tr><td colSpan={9} className="muted">Aucune donnée pour l’instant.</td></tr>}
            {dash.by_channel.map((c) => (
              <tr key={c.channel}><td>{channelLabel(c.channel)}</td><td>{c.total}</td>
                <td>{c.contacted} <span className="small muted">{pct(c.contacted, c.total)}</span></td>
                <td>{c.replied} <span className="small muted">{pct(c.replied, c.total)}</span></td>
                <td>{c.demo_sent} <span className="small muted">{pct(c.demo_sent, c.total)}</span></td>
                <td>{c.trial} <span className="small muted">{pct(c.trial, c.total)}</span></td>
                <td>{c.paid} <span className="small muted">{pct(c.paid, c.total)}</span></td>
                <td>{c.lost}</td><td>{c.opted_out}</td></tr>
            ))}
          </tbody>
        </table></div>
        <p className="small muted">Canaux suivis : {CHANNELS.map(([, l]) => l).join(", ")}.</p>
      </section>

      {dash.by_sales && (
        <section className="card">
          <h2>Par commercial</h2>
          <div className="table-scroll"><table>
            <thead><tr><th>Commercial</th><th>Prospects</th><th>Contactés</th><th>Démos</th><th>Essais</th><th>Payants</th><th>Relances en retard</th></tr></thead>
            <tbody>{dash.by_sales.map((s) => (
              <tr key={s.user_id ?? "aucun"}><td className="small">{s.email ?? "Non attribué"}</td><td>{s.total}</td><td>{s.contacted}</td><td>{s.demo_sent}</td><td>{s.trial}</td><td>{s.paid}</td>
                <td className={s.overdue ? "retard" : ""}>{s.overdue}</td></tr>))}</tbody>
          </table></div>
        </section>
      )}

      <section className="card">
        <h2>Commissions</h2>
        <p className="small muted">Estimation calculée uniquement à partir des règles validées par Admin, au passage en « Abonnement payant » (vérifié par Admin). Aucune commission sur une démo ou un essai gratuit. Le versement suit le contrat signé, pas cet écran.</p>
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
