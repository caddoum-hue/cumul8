import { requireSales } from "../access";
import { loadLeads } from "./data";
import { Dashboard } from "./Dashboard";

/** La recherche de nouveaux commerces interroge les registres un par un : jusqu'à une minute. */
export const maxDuration = 120;

export default async function Page() {
  const { sb, user } = await requireSales("/sales/prospection");
  return <Dashboard leads={await loadLeads(sb, user.id)} now={new Date().toISOString()} />;
}
