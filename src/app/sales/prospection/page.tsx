import { STATUSES } from "@/lib/prospection";
import { requireSales } from "../access";
import { loadLeads } from "./data";
import { Dashboard } from "./Dashboard";

/** La recherche de nouveaux commerces interroge les registres un par un : jusqu'à une minute. */
export const maxDuration = 120;

/** Filtres posés par les liens du centre de contrôle (?vue=relances, ?statut=a_repondu). Toute autre valeur est ignorée. */
export default async function Page({ searchParams }: { searchParams: Promise<{ vue?: string; statut?: string }> }) {
  const sp = await searchParams;
  const depart = { vue: sp.vue === "relances" ? sp.vue : "", statut: STATUSES.some(([k]) => k === sp.statut) ? sp.statut! : "" };
  const { sb, user } = await requireSales("/sales/prospection");
  return <Dashboard leads={await loadLeads(sb, user.id)} now={new Date().toISOString()} depart={depart} />;
}
