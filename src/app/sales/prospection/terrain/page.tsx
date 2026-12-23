import { requireSales } from "../../access";
import { loadLeads } from "../data";
import { Terrain } from "./Terrain";

export default async function Page() {
  const { sb, user } = await requireSales("/sales/prospection/terrain");
  return <Terrain leads={await loadLeads(sb, user.id)} now={new Date().toISOString()} />;
}
