import Link from "next/link";
import type { Prospect } from "@/lib/crm";
import { requireSales } from "../access";
import { ProspectCard, today } from "../ProspectCard";
import { TaskList, type Task } from "../ProspectWidgets";

export default async function Page() {
  const { sb, user } = await requireSales("/sales/relances");
  const t = today();
  const [{ data: tasks }, { data: actions }] = await Promise.all([
    sb.from("prospect_tasks").select("id, kind, title, due_on, done_at, prospect_id, prospects(business_name)").eq("assigned_to", user.id).is("done_at", null).order("due_on").limit(500),
    sb.from("prospects").select("id, business_name, sector, city, district, potential, next_action, next_action_on, stage").eq("assigned_to", user.id)
      .lte("next_action_on", t).not("stage", "in", "(perdu,ne_plus_contacter)").order("next_action_on").limit(200),
  ]);
  const all = (tasks ?? []) as unknown as Task[];
  const late = all.filter((x) => x.due_on < t), now = all.filter((x) => x.due_on === t), next = all.filter((x) => x.due_on > t);
  return (
    <>
      <h1>Relances</h1>
      <section className="card"><h2>En retard ({late.length})</h2><TaskList tasks={late} showProspect /></section>
      <section className="card"><h2>Aujourd’hui ({now.length})</h2><TaskList tasks={now} showProspect /></section>
      <section className="card"><h2>Prochainement ({next.length})</h2><TaskList tasks={next.slice(0, 100)} showProspect /></section>
      <section className="card">
        <h2>« Prochaine action » échue sur la fiche ({actions?.length ?? 0})</h2>
        {(actions ?? []).length === 0 ? <p className="muted small">Rien à rattraper.</p> : (
          <div className="grille">{(actions as unknown as Prospect[]).map((p) => <ProspectCard key={p.id} p={p} />)}</div>
        )}
        <p className="small muted">Astuce : programmez une relance depuis la <Link href="/sales">fiche du prospect</Link> pour la retrouver ici.</p>
      </section>
    </>
  );
}
