import { requireSales } from "../../access";
import { ImportLeads } from "./ImportLeads";

export default async function Page() {
  await requireSales("/sales/prospection/import");
  return <ImportLeads />;
}
