import Link from "next/link";
import { sectorLabel, type Prospect } from "@/lib/crm";

export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

export function ProspectCard({ p }: { p: Prospect }) {
  const late = p.next_action_on && p.next_action_on < today();
  return (
    <Link href={`/sales/prospect/${p.id}`} className="fiche">
      <strong>{p.potential && <span className={`pot pot-${p.potential}`}>{p.potential}</span>}{p.business_name}{p.is_test && <span className="tag" style={{ marginLeft: 6 }}>Test</span>}</strong>
      <span className="small">{[sectorLabel(p.sector), p.district || p.city].filter(Boolean).join(" · ")}</span>
      {p.next_action && <span className={`small${late ? " retard" : ""}`} style={{ display: "block" }}>
        → {p.next_action}{p.next_action_on ? ` · ${new Date(p.next_action_on).toLocaleDateString("fr-FR")}` : ""}</span>}
    </Link>
  );
}

