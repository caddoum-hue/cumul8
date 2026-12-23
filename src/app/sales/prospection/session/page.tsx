import { requireSales } from "../../access";
import { loadLeads } from "../data";
import { Session } from "./Session";

export default async function Page() {
  const { sb, user, isAdmin } = await requireSales("/sales/prospection/session");
  return <Session leads={await loadLeads(sb, user.id)} isAdmin={isAdmin} now={new Date().toISOString()} />;
}
