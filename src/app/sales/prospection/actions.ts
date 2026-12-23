"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";
import { requireSales } from "../access";
import { loadHistory, type HistoryLine } from "./data";
import { STATUS_KEYS } from "@/lib/prospection";
import { editSchema, leadRowSchema, MAX_ROWS, type LeadEdit, type LeadRow } from "@/lib/prospection/import";
import { discover } from "@/lib/prospection/decouverte";
import { cityOf, tradeOf } from "@/lib/prospection/villes";
import { ACTIVITIES } from "@/lib/prospection";

export type Result = { ok: true } | { ok: false; error: string; code?: string };
const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const MESSAGES: Record<string, string> = {
  prospect_opposed: "Ce commerce a demandé à ne plus être contacté.",
  rne_locked: "Messages bloqués : ce commerce a refusé la prospection au registre. Un admin peut débloquer la fiche.",
  recently_contacted: "Ce commerce a déjà été contacté il y a moins de 3 jours.",
  prospect_duplicate: "Ces coordonnées appartiennent déjà à un autre commerce de la base.",
};
function failure(e: { message: string }): { ok: false; error: string; code?: string } {
  const code = Object.keys(MESSAGES).find((k) => e.message.includes(k));
  return { ok: false, error: code ? MESSAGES[code] : frenchError(errorCode(e.message)), code };
}
const invalid = { ok: false as const, error: frenchError("invalid_input") };
const refresh = () => revalidatePath("/sales", "layout");

const statusSchema = z.object({
  id: uuid, status: z.enum(STATUS_KEYS), kind: z.enum(["", "dm", "email", "appel", "visite", "reponse", "autre"]).default(""),
  note: z.string().trim().max(1000).default(""), variant: z.string().max(60).default(""), followOn: z.union([z.literal(""), isoDate]).default(""), force: z.boolean().default(false),
});
export type StatusInput = z.input<typeof statusSchema>;
/** Changement de statut, avec contact, note et relance facultatifs. Toujours déclenché par un bouton explicite. */
export async function setLeadStatus(input: StatusInput): Promise<Result> {
  const p = statusSchema.safeParse(input);
  if (!p.success) return invalid;
  const sb = await supabaseServer();
  const { error } = await sb.rpc("sales_lead_status", {
    p_prospect: p.data.id, p_status: p.data.status, p_kind: p.data.kind, p_note: p.data.note, p_variant: p.data.variant,
    p_follow_on: p.data.followOn || null, p_force: p.data.force,
  });
  if (error) return failure(error);
  refresh();
  return { ok: true };
}

const noteSchema = z.object({
  id: uuid, type: z.enum(["note", "erreur", "message", "exclure", "debloquer_rne"]), text: z.string().max(3000), key: z.string().max(40).default(""),
});
export async function saveLeadNote(input: z.input<typeof noteSchema>): Promise<Result> {
  const p = noteSchema.safeParse(input);
  if (!p.success) return invalid;
  const sb = await supabaseServer();
  const { error } = await sb.rpc("sales_lead_note", { p_prospect: p.data.id, p_type: p.data.type, p_text: p.data.text, p_key: p.data.key });
  if (error) return failure(error);
  refresh();
  return { ok: true };
}

export async function scheduleFollowUp(id: string, date: string): Promise<Result> {
  if (!uuid.safeParse(id).success || !isoDate.safeParse(date).success) return { ok: false, error: "Choisissez une date." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("sales_add_task", { p_prospect: id, p_kind: "relance", p_title: "Relancer", p_due_on: date });
  if (error) return failure(error);
  refresh();
  return { ok: true };
}

export async function patchLead(id: string, data: LeadEdit): Promise<Result> {
  const p = editSchema.safeParse(data);
  if (!uuid.safeParse(id).success) return invalid;
  if (!p.success) return { ok: false, error: `Vérifiez : ${p.error.issues.map((i) => `${i.path.join(".")} (${i.message})`).join(", ")}.` };
  const sector = p.data.activity ? { sector: ACTIVITIES[p.data.activity].sector } : {};
  const sb = await supabaseServer();
  const { error } = await sb.rpc("sales_lead_patch", { p_prospect: id, p_data: { ...p.data, ...sector } });
  if (error) return failure(error);
  refresh();
  return { ok: true };
}

export async function leadHistory(id: string): Promise<HistoryLine[]> {
  if (!uuid.safeParse(id).success) return [];
  return loadHistory(await supabaseServer(), id);
}

export type ImportLine = { line: number; name: string; status: "new" | "known" | "opposed" | "error"; id?: string; reason?: string; owner?: "me" | "other"; completed?: string; updated?: string };
export type ImportReport = { inserted: number; completed: number; results: ImportLine[] };
export async function importLeads(rows: LeadRow[], dryRun: boolean): Promise<{ ok: true; data: ImportReport } | { ok: false; error: string }> {
  const p = z.array(leadRowSchema).min(1).max(MAX_ROWS).safeParse(rows);
  if (!p.success) return { ok: false, error: `Entre 1 et ${MAX_ROWS} fiches valides par import.` };
  const sb = await supabaseServer();
  const { data, error } = dryRun ? await sb.rpc("sales_leads_check", { p_rows: p.data }) : await sb.rpc("sales_leads_import", { p_rows: p.data, p_dry_run: false });
  if (error) return failure(error);
  if (!dryRun) refresh();
  return { ok: true, data: data as ImportReport };
}

export type DiscoverReport = ImportReport & { since: string; notices: number; ignored: number; failed: number; truncated: boolean };
/** « Rechercher les nouveaux commerces » : BODACC et Sirene, puis ajout sans doublon. Statuts, notes et oppositions existants ne bougent pas. */
export async function findNewLeads(cityKey: string, tradeKey: string, sinceDays: number): Promise<{ ok: true; data: DiscoverReport } | { ok: false; error: string }> {
  await requireSales("/sales/prospection");
  const city = cityOf(cityKey);
  const trade = tradeOf(tradeKey);
  if (!city || !trade || ![7, 15, 30, 60, 90].includes(sinceDays)) return invalid;
  const day = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  const since = day(new Date(Date.now() - sinceDays * 86_400_000));
  let found;
  try {
    found = await discover(city, trade, since, day(new Date()));
  } catch {
    return { ok: false, error: "Les registres publics ne répondent pas pour le moment. Réessayez dans quelques minutes." };
  }
  const { leads, ...stats } = found;
  if (leads.length === 0) return { ok: true, data: { inserted: 0, completed: 0, results: [], since, ...stats } };
  const r = await importLeads(leads.map((l) => ({ ...l, sector: ACTIVITIES[l.activity].sector })), false);
  return r.ok ? { ok: true, data: { ...r.data, since, ...stats } } : r;
}
