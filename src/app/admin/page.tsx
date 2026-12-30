import { Entete } from "@/components/espace/ui";
import { exigerAdmin } from "@/app/controle/acces";
import { euros } from "@/lib/pricing";
import { DemoRequests, EstablishmentsTable } from "./AdminWidgets";

export default async function Page() {
  const { sb, porte } = await exigerAdmin("/admin");
  if (porte) return porte;
  const [ov, ests, reqs, sales, offres] = await Promise.all([
    sb.rpc("admin_overview"), sb.rpc("admin_list_establishments"), sb.rpc("admin_list_demo_requests"), sb.rpc("admin_list_sales"),
    sb.from("billing_offers").select("establishment_id, yearly_cents"),
  ]);
  const o = ov.data ?? {};
  const tiles: [string, string | number][] = [
    ["Pilotes en essai", o.pilots_in_trial], ["Essais terminés sans souscription", o.trial_ended], ["Abonnements payants", o.subscriptions_active], ["Abonnés, essai en cours", o.subscriptions_scheduled],
    ["Impayés", o.past_due], ["Résiliations", o.canceled], ["Désactivés", o.disabled], ["Non activés", o.drafts],
    ["MRR (hors essais et tests)", euros(o.mrr_cents ?? 0)], ["Encaissé net (Stripe)", euros(o.collected_cents ?? 0)], ["Demandes de démo à distribuer", o.demo_requests_new],
  ];
  return (
    <>
      <Entete titre="Admin" sous="Commerces clients, abonnements et demandes reçues par le site." />
      <div className="kpis-grille">
        {tiles.map(([l, v]) => <div key={l} className="kpi"><div className="small muted">{l}</div><div className="val">{v ?? 0}</div></div>)}
      </div>
      <p className="small muted">Encaissements : uniquement ceux confirmés par un webhook Stripe signé.</p>
      <section className="card" id="demandes"><h2>Demandes de démo</h2><div className="table-defile"><DemoRequests rows={reqs.data ?? []} sales={sales.data ?? []} /></div></section>
      <section className="card" id="commerces"><h2>Commerces</h2><div className="table-defile"><EstablishmentsTable rows={ests.data ?? []} offres={Object.fromEntries((offres.data ?? []).map((x) => [x.establishment_id, x.yearly_cents]))} /></div></section>
    </>
  );
}
