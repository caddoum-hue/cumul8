import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { requireSales, myProspects } from "../access";
import { DemoForm } from "../DemoForm";

export const metadata: Metadata = { title: "Nouvelle démo · Cumul8 Sales", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ prospect?: string }> }) {
  const { sb, user } = await requireSales("/sales/demos/nouvelle");
  const { prospect } = await searchParams;
  const prospects = await myProspects(sb, user.id);
  return (
    <>
      <TopBar right={<Link href="/sales/demos" className="btn secondaire" style={{ minHeight: 36, padding: "4px 12px" }}>← Démos</Link>} />
      <main className="wrap-wide">
        <h1>Nouvelle démo</h1>
        <p className="muted">La démo est fictive et clairement présentée comme telle. Aucun compte commerçant n’est créé sans l’accord du prospect.</p>
        <DemoForm prospects={prospects} prospectId={prospects.some((p) => p.id === prospect) ? prospect : null} />
      </main>
    </>
  );
}
