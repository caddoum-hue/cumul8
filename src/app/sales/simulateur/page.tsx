import { Calculator } from "@/components/landing/Calculator";
import { requireSales } from "../access";

export default async function Page() {
  await requireSales("/sales/simulateur");
  return (<><h1>Simulateur pour le rendez-vous</h1><Calculator /></>);
}
