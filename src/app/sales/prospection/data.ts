import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LEAD_COLUMNS, type Lead, type LeadFields } from "@/lib/prospection";

const COLUMNS = `id, business_name, sector, city, district, address, postal_code, latitude, longitude, website, instagram, phone, email, data_source, source_url, verified_on, stage, opposed_at, notes, created_at, is_test, prospect_leads!inner(${LEAD_COLUMNS})`;
type Row = Omit<Lead, keyof LeadFields | "next_due"> & { prospect_leads: LeadFields | LeadFields[] };

const flat = (r: Row, due: Map<string, string>): Lead => {
  const { prospect_leads, ...p } = r;
  const lead = Array.isArray(prospect_leads) ? prospect_leads[0] : prospect_leads;
  return { ...p, ...lead, next_due: due.get(p.id) ?? null };
};

/** Prospects de la personne connectée (la base filtre aussi), avec leur prochaine relance. Lecture par pages de 1000. */
export async function loadLeads(sb: SupabaseClient, user: string, id?: string): Promise<Lead[]> {
  const rows: Row[] = [];
  for (let from = 0; from < 10_000; from += 1000) {
    let q = sb.from("prospects").select(COLUMNS).order("created_at", { ascending: false }).order("id").range(from, from + 999);
    q = id ? q.eq("id", id) : q.eq("assigned_to", user).eq("is_test", false);
    const { data, error } = await q;
    if (error) throw new Error("Lecture des prospects impossible.");
    rows.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 1000) break;
  }
  const due = new Map<string, string>();
  let t = sb.from("prospect_tasks").select("prospect_id, due_on").is("done_at", null).order("due_on").limit(1000);
  t = id ? t.eq("prospect_id", id) : t.eq("assigned_to", user);
  const { data: tasks } = await t;
  for (const x of tasks ?? []) if (!due.has(x.prospect_id)) due.set(x.prospect_id, x.due_on);
  return rows.map((r) => flat(r, due));
}

export type HistoryLine = { id: number; prospect_id: string; action: string; details: Record<string, string>; created_at: string };
export async function loadHistory(sb: SupabaseClient, id: string): Promise<HistoryLine[]> {
  const { data } = await sb.from("prospect_history").select("id, prospect_id, action, details, created_at").eq("prospect_id", id).order("id", { ascending: false }).limit(100);
  return (data ?? []) as HistoryLine[];
}
