import Link from "next/link";
import { OPEN_STAGES, STAGES, type Prospect } from "@/lib/crm";
import { ProspectCard } from "./ProspectCard";
import { PROSPECT_COLUMNS, requireSales } from "./access";
import { FilterBar } from "./FilterBar";
import { applyFilters, distinctValues, readFilters } from "./filters";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { sb, user, isAdmin } = await requireSales("/sales");
  const f = readFilters(await searchParams);
  await sb.rpc("sales_sync_linked");
  const [{ data, error }, values, sales] = await Promise.all([
    applyFilters(sb.from("prospects").select(PROSPECT_COLUMNS), f, user.id, isAdmin).order("potential", { ascending: true, nullsFirst: false }).order("updated_at", { ascending: false }).limit(2000),
    distinctValues(sb, user.id, isAdmin),
    isAdmin ? sb.rpc("admin_list_sales") : Promise.resolve({ data: [] }),
  ]);
  const prospects = (data ?? []) as Prospect[];
  const exportQs = new URLSearchParams(f as Record<string, string>).toString();
  const shown = f.statut && f.statut !== "ouverts" ? STAGES.filter(([k]) => k === f.statut) : STAGES.filter(([k]) => f.statut !== "ouverts" || (OPEN_STAGES as string[]).includes(k));
  return (
    <>
      <div className="entete">
        <h1>Pipeline</h1>
        <div className="row">
          <Link className="btn" href="/sales/prospect/nouveau">Nouveau prospect</Link>
          <a className="btn secondaire" href={`/sales/export${exportQs ? `?${exportQs}` : ""}`}>Exporter (CSV)</a>
        </div>
      </div>
      <p className="muted small">{isAdmin ? "Admin : vos dossiers par défaut, choisissez « Tous » pour l’équipe." : "Vous voyez uniquement vos dossiers."} Coordonnées professionnelles publiques uniquement.</p>
      <FilterBar f={f} action="/sales" {...values} isAdmin={isAdmin} sales={(sales.data ?? []) as { user_id: string; email: string }[]} />
      {error && <p className="alert err">Chargement impossible. Réessayez.</p>}
      <p className="small muted">{prospects.length} prospect{prospects.length > 1 ? "s" : ""}</p>
      <div className="pipeline">
        {shown.map(([stage, label]) => {
          const list = prospects.filter((p) => p.stage === stage);
          return (
            <section key={stage} className={`colonne${list.length ? "" : " vide"}`} aria-label={label}>
              <h2><span>{label}</span><span className="muted">{list.length}</span></h2>
              {list.slice(0, 60).map((p) => <ProspectCard key={p.id} p={p} />)}
              {list.length > 60 && <p className="small muted">+ {list.length - 60} autres : affinez les filtres.</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}
