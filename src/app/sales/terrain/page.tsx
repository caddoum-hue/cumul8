import Link from "next/link";
import { mapsUrl, sectorLabel, stageLabel, telHref, type Prospect } from "@/lib/crm";
import { PROSPECT_COLUMNS, requireSales } from "../access";
import { distinctValues, readFilters } from "../filters";
import { InteractionForm } from "../ProspectWidgets";

/** Vue terrain : une tournée ou un quartier, triés par adresse, gros boutons, journal en 2 gestes. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { sb, user } = await requireSales("/sales/terrain");
  const f = readFilters(await searchParams);
  const values = await distinctValues(sb, user.id, false);
  let q = sb.from("prospects").select(PROSPECT_COLUMNS).eq("assigned_to", user.id).not("stage", "in", "(perdu,ne_plus_contacter,abonnement_payant)");
  if (f.tournee) q = q.eq("route", f.tournee);
  if (f.quartier) q = q.eq("district", f.quartier);
  if (f.potentiel) q = q.eq("potential", f.potentiel);
  const { data } = await q.order("route", { nullsFirst: false }).order("district", { nullsFirst: false }).order("postal_code").order("address").limit(f.tournee || f.quartier ? 300 : 40);
  const list = (data ?? []) as unknown as Prospect[];
  return (
    <>
      <h1>Terrain</h1>
      <form method="get" className="card filtres">
        <div><label htmlFor="t-t">Tournée</label><select id="t-t" name="tournee" defaultValue={f.tournee ?? ""}><option value="">Toutes</option>{values.routes.map((r) => <option key={r}>{r}</option>)}</select></div>
        <div><label htmlFor="t-q">Quartier</label><select id="t-q" name="quartier" defaultValue={f.quartier ?? ""}><option value="">Tous</option>{values.districts.map((r) => <option key={r}>{r}</option>)}</select></div>
        <div><label htmlFor="t-p">Potentiel</label><select id="t-p" name="potentiel" defaultValue={f.potentiel ?? ""}><option value="">Tous</option><option>A</option><option>B</option><option>C</option></select></div>
        <div><button className="btn compact-btn">Afficher</button></div>
      </form>
      {!f.tournee && !f.quartier && <p className="small muted">Choisissez une tournée ou un quartier pour voir tout le parcours (40 premiers affichés).</p>}
      <p className="small muted">{list.length} commerce{list.length > 1 ? "s" : ""} · horaires d’ouverture à vérifier avant de passer.</p>
      {list.map((p, i) => {
        const maps = mapsUrl(p);
        return (
          <article key={p.id} className="card" style={{ padding: 16 }}>
            <div className="entete">
              <h2 style={{ fontSize: "1.15rem", margin: 0 }}><span className="muted small">{i + 1}. </span>{p.potential && <span className={`pot pot-${p.potential}`}>{p.potential}</span>}{p.business_name}</h2>
              <span className="tag">{stageLabel(p.stage)}</span>
            </div>
            <p className="small muted" style={{ margin: "4px 0" }}>{sectorLabel(p.sector)} · {[p.address, p.postal_code, p.city].filter(Boolean).join(" ")}</p>
            {p.next_action && <p className="small" style={{ margin: "4px 0" }}>→ {p.next_action}</p>}
            {p.objections && <p className="small muted" style={{ margin: "4px 0" }}>Objections : {p.objections}</p>}
            <div className="actions-terrain">
              {maps && <a className="btn" href={maps} target="_blank" rel="noopener noreferrer">Itinéraire</a>}
              {p.phone && <a className="btn secondaire" href={telHref(p.phone)}>Appeler</a>}
              {p.instagram && <a className="btn secondaire" href={`https://www.instagram.com/${p.instagram}/`} target="_blank" rel="noopener noreferrer">Instagram</a>}
              <Link className="btn secondaire" href={`/sales/prospect/${p.id}`}>Fiche</Link>
            </div>
            <details>
              <summary style={{ cursor: "pointer", fontWeight: 550 }}>Noter le passage</summary>
              <InteractionForm prospect={p.id} stage={p.stage} opposed={false} compact />
            </details>
          </article>
        );
      })}
    </>
  );
}
