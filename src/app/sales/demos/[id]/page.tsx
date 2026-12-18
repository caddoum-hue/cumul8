import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import type { DemoData } from "@/lib/demo/modeles";
import { requireSales, myProspects } from "../access";
import { DemoForm } from "../DemoForm";

export const metadata: Metadata = { title: "Modifier la démo · Cumul8 Sales", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user } = await requireSales(`/sales/demos/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await sb.from("sales_demos").select("*").eq("id", id).is("revoked_at", null).maybeSingle();
  if (!data) notFound();
  const prospects = await myProspects(sb, user.id);
  return (
    <>
      <TopBar right={<Link href="/sales/demos" className="btn secondaire" style={{ minHeight: 36, padding: "4px 12px" }}>← Démos</Link>} />
      <main className="wrap-wide">
        <h1>Modifier la démo</h1>
        <p className="muted">Le lien reste le même : le prospect voit la nouvelle version en rouvrant la page.</p>
        <DemoForm demo={data as DemoData} id={id} prospects={prospects} prospectId={data.prospect_id} />
      </main>
    </>
  );
}
