import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSales } from "../../access";
import { loadLeads } from "../data";
import { LeadPanel } from "../LeadPanel";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user, isAdmin } = await requireSales(`/sales/prospection/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [lead] = await loadLeads(sb, user.id, id);
  if (!lead) notFound();
  return (
    <>
      <p className="small"><Link href="/sales/prospection">← Tous les prospects</Link></p>
      <LeadPanel key={lead.id} lead={lead} isAdmin={isAdmin} now={new Date().toISOString()} heading="h1" />
    </>
  );
}
