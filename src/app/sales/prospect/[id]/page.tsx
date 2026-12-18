import Link from "next/link";
import { notFound } from "next/navigation";
import { channelLabel, mapsUrl, stageLabel, telHref, type Prospect } from "@/lib/crm";
import { PROSPECT_COLUMNS, requireSales } from "../../access";
import { ProspectForm } from "../../ProspectForm";
import { InteractionForm, TaskForm, TaskList, type Task } from "../../ProspectWidgets";

type History = { id: number; action: string; details: Record<string, string>; created_at: string };
type Est = { id: string; name: string; city: string | null };
const when = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

function describe(h: History): string {
  switch (h.action) {
    case "create": return `Fiche créée (${stageLabel(h.details.stage)})`;
    case "import": return `Importé depuis un fichier CSV (${stageLabel(h.details.stage)})`;
    case "stage": return `Statut : ${stageLabel(h.details.from)} → ${stageLabel(h.details.to)}${h.details.measured ? " (mesuré sur le compte commerçant)" : ""}`;
    case "link": return h.details.establishment ? "Compte commerçant lié par Admin" : "Compte commerçant détaché par Admin";
    case "interaction": return `${({ visite: "Visite", appel: "Appel", email: "Email", dm: "DM Instagram", rendez_vous: "Rendez-vous", reponse: "Réponse du commerce", autre: "Échange" } as Record<string, string>)[h.details.kind] ?? "Échange"}${h.details.summary ? ` : ${h.details.summary}` : ""}`;
    case "opposition": return "Opposition à la prospection enregistrée";
    case "assign": return "Attribué (demande de démo du site)";
    case "reassign": return `Réattribué par Admin${h.details.reason ? ` : ${h.details.reason}` : ""}`;
    default: return h.action;
  }
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, isAdmin } = await requireSales(`/sales/prospect/${id}`);
  if (id === "nouveau") {
    return (
      <>
        <h1>Nouveau prospect</h1>
        <p className="muted small">Uniquement des informations professionnelles publiques, avec leur source. Une donnée inconnue reste vide.</p>
        <section className="card"><ProspectForm isAdmin={isAdmin} /></section>
      </>
    );
  }
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  // Étapes mesurées (essai, premier tampon, actif J+7, payant) mises à jour d'après le compte commerçant lié.
  await sb.rpc("sales_sync_linked");
  const [{ data: p }, { data: hist }, { data: tasks }, { data: ests }] = await Promise.all([
    sb.from("prospects").select(PROSPECT_COLUMNS).eq("id", id).maybeSingle(),
    sb.from("prospect_history").select("id, action, details, created_at").eq("prospect_id", id).order("id", { ascending: false }).limit(100),
    sb.from("prospect_tasks").select("id, kind, title, due_on, done_at, prospect_id").eq("prospect_id", id).order("due_on"),
    isAdmin ? sb.rpc("admin_unlinked_establishments") : Promise.resolve({ data: [] }),
  ]);
  if (!p) notFound();
  const prospect = p as unknown as Prospect;
  const opposed = Boolean(prospect.opposed_at);
  const maps = mapsUrl(prospect);
  return (
    <>
      <p className="small"><Link href="/sales">← Pipeline</Link></p>
      <div className="entete">
        <h1>{prospect.potential && <span className={`pot pot-${prospect.potential}`}>{prospect.potential}</span>}{prospect.business_name}</h1>
        <span className="row">{prospect.is_test && <span className="tag">Test</span>}{prospect.establishment_id && <span className="tag">Compte lié</span>}<span className="tag">{stageLabel(prospect.stage)}</span></span>
      </div>
      <p className="muted small">{[prospect.address, prospect.postal_code, prospect.city].filter(Boolean).join(" ")}{prospect.district ? ` · ${prospect.district}` : ""} · {channelLabel(prospect.source)}
        {prospect.last_interaction_at && ` · dernier échange le ${when(prospect.last_interaction_at)}`}</p>
      <div className="actions-terrain">
        {prospect.phone && !opposed && <a className="btn" href={telHref(prospect.phone)}>Appeler</a>}
        {maps && <a className="btn secondaire" href={maps} target="_blank" rel="noopener noreferrer">Itinéraire</a>}
        {prospect.instagram && !opposed && <a className="btn secondaire" href={`https://www.instagram.com/${prospect.instagram}/`} target="_blank" rel="noopener noreferrer">Instagram</a>}
        {prospect.website && <a className="btn secondaire" href={prospect.website} target="_blank" rel="noopener noreferrer">Site</a>}
        {prospect.demo_url && <a className="btn secondaire" href={prospect.demo_url} target="_blank" rel="noopener noreferrer">Voir la démo</a>}
        {!opposed && <Link className="btn secondaire" href={`/sales/demos/nouvelle?prospect=${prospect.id}`}>Créer une démo</Link>}
      </div>
      {opposed && <p className="opposition">Ce commerce a demandé à ne plus être contacté. Aucun appel, email, DM ni visite de prospection.</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "0 14px" }}>
        <section className="card">
          <h2>Noter un échange</h2>
          <InteractionForm prospect={prospect.id} stage={prospect.stage} opposed={opposed} />
        </section>
        <section className="card">
          <h2>Relances</h2>
          <TaskList tasks={(tasks ?? []) as Task[]} />
          {!opposed && <TaskForm prospect={prospect.id} />}
        </section>
      </div>
      <section className="card"><h2>Fiche</h2><ProspectForm p={prospect} isAdmin={isAdmin} establishments={(ests ?? []) as Est[]} /></section>
      <section className="card">
        <h2>Historique</h2>
        <ol className="historique">
          {((hist ?? []) as History[]).map((h) => <li key={h.id}><span className="small muted">{when(h.created_at)}</span><br />{describe(h)}</li>)}
        </ol>
      </section>
    </>
  );
}
