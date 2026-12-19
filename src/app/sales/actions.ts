"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";
import {
  CHANNEL_KEYS, MAX_IMPORT_ROWS, STAGE_KEYS, normalizeInstagram, normalizeUrl, prospectSchema, type ImportRow,
} from "@/lib/crm";

type State = { ok?: string; error?: string } | undefined;
const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function message(e: { message: string } | null) {
  const code = errorCode(e?.message);
  if (code === "unknown" && e?.message.includes("prospect_duplicate")) return "Ce commerce est déjà dans le CRM (même nom et code postal, téléphone, email, site ou Instagram).";
  if (e?.message.includes("prospect_opposed")) return "Ce commerce a demandé à ne plus être contacté.";
  if (e?.message.includes("already_linked")) return "Ce compte commerçant est déjà lié à un autre prospect.";
  if (e?.message.includes("rule_validated")) return "Une règle validée ne se modifie plus : archivez-la et créez-en une nouvelle.";
  return frenchError(code);
}

/** Création ou mise à jour d'une fiche prospect. */
export async function saveProspect(_: State, form: FormData): Promise<State> {
  const f = (k: string) => String(form.get(k) ?? "").trim();
  const id = f("id");
  const parsed = prospectSchema.safeParse({
    business_name: f("business_name"), sector: f("sector"), city: f("city"), district: f("district"), address: f("address"),
    postal_code: f("postal_code"), latitude: f("latitude").replace(",", "."), longitude: f("longitude").replace(",", "."),
    website: normalizeUrl(f("website")), instagram: normalizeInstagram(f("instagram")), phone: f("phone"),
    email: f("email").toLowerCase(), contact_name: f("contact_name"), data_source: f("data_source"),
    source_url: normalizeUrl(f("source_url")), verified_on: f("verified_on"), potential: f("potential"),
    potential_reason: f("potential_reason"), route: f("route"), source: f("source") || "terrain",
    stage: f("stage") || "a_qualifier", do_not_contact: form.get("do_not_contact") === "on", objections: f("objections"),
    notes: f("notes"), next_action: f("next_action"), next_action_on: f("next_action_on"), demo_url: f("demo_url") ? normalizeUrl(f("demo_url")) : "",
    message_variant: f("message_variant"), lost_reason: f("lost_reason"), is_test: form.get("is_test") === "on",
  });
  if (!parsed.success) return { error: `Vérifiez : ${parsed.error.issues.map((i) => i.message).join(", ")}.` };
  if (id && !uuid.safeParse(id).success) return { error: frenchError("invalid_input") };
  const sb = await supabaseServer();
  const est = f("establishment_id");
  if (est && !uuid.safeParse(est).success) return { error: frenchError("invalid_input") };
  // Le lien vers un compte commerçant n'est pris en compte que pour Admin (revérifié en base).
  const p_data = form.has("establishment_id") ? { ...parsed.data, establishment_id: est } : parsed.data;
  const { data, error } = await sb.rpc("sales_save_prospect", { p_id: id || null, p_data });
  if (error) return { error: message(error) };
  revalidatePath("/sales", "layout");
  if (!id) redirect(`/sales/prospect/${data}`);
  return { ok: "Fiche enregistrée." };
}

const interactionSchema = z.object({
  prospect: uuid, kind: z.enum(["appel", "email", "dm", "visite", "rendez_vous", "reponse", "autre"]),
  summary: z.string().trim().max(1000), stage: z.union([z.literal(""), z.enum(STAGE_KEYS)]), variant: z.string().trim().max(60).optional(),
});
/** Journal : visite, appel, DM... avec changement d'étape facultatif. */
export async function logInteraction(_: State, form: FormData): Promise<State> {
  const p = interactionSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: frenchError("invalid_input") };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("sales_log_interaction", { p_prospect: p.data.prospect, p_kind: p.data.kind, p_summary: p.data.summary, p_stage: p.data.stage, p_variant: p.data.variant ?? "" });
  if (error) return { error: message(error) };
  const due = String(form.get("relance_on") ?? "");
  if (isoDate.safeParse(due).success) {
    const { error: e2 } = await sb.rpc("sales_add_task", { p_prospect: p.data.prospect, p_kind: "relance", p_title: String(form.get("relance_title") || "Relancer"), p_due_on: due });
    if (e2) return { error: message(e2) };
  }
  revalidatePath("/sales", "layout");
  return { ok: "Noté dans le journal." };
}

const taskSchema = z.object({
  prospect: uuid, kind: z.enum(["relance", "appel", "email", "dm", "visite", "rendez_vous", "autre"]),
  title: z.string().trim().min(1).max(200), due_on: isoDate,
});
export async function addTask(_: State, form: FormData): Promise<State> {
  const p = taskSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Indiquez une action et une date." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("sales_add_task", { p_prospect: p.data.prospect, p_kind: p.data.kind, p_title: p.data.title, p_due_on: p.data.due_on });
  if (error) return { error: message(error) };
  revalidatePath("/sales", "layout");
  return { ok: "Relance programmée." };
}

export async function setTaskDone(task: string, done: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!uuid.safeParse(task).success) return { ok: false, error: frenchError("invalid_input") };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("sales_set_task_done", { p_task: task, p_done: done });
  revalidatePath("/sales", "layout");
  return error ? { ok: false, error: message(error) } : { ok: true };
}

export type ImportResult = { inserted: number; results: { line: number; status: "ok" | "duplicate" | "error"; reason?: string; owner?: "me" | "other" }[] };
/** Import CSV (lignes déjà lues par le navigateur, recontrôlées ici). dryRun : vérification sans écriture. */
export async function importProspects(rows: ImportRow[], dryRun: boolean): Promise<{ ok: true; data: ImportResult } | { ok: false; error: string }> {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_IMPORT_ROWS) return { ok: false, error: `Entre 1 et ${MAX_IMPORT_ROWS} lignes par import.` };
  const clean = [];
  for (const r of rows) {
    const p = prospectSchema.safeParse(r);
    if (!p.success || !Number.isInteger(r.line) || p.data.stage === "abonnement_payant" || (r.last_interaction_on && !isoDate.safeParse(r.last_interaction_on).success)) {
      return { ok: false, error: `Ligne ${r.line} invalide. Revérifiez le fichier.` };
    }
    clean.push({ ...p.data, line: r.line, last_interaction_on: r.last_interaction_on || "" });
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("sales_import_prospects", { p_rows: clean, p_dry_run: dryRun });
  if (error) return { ok: false, error: message(error) };
  if (!dryRun) revalidatePath("/sales", "layout");
  return { ok: true, data: data as ImportResult };
}

const ruleSchema = z.object({
  label: z.string().trim().min(2).max(120), channel: z.union([z.literal(""), z.enum(CHANNEL_KEYS)]),
  kind: z.enum(["fixe", "pourcentage"]),
  amount_eur: z.string().trim().regex(/^(\d+([.,]\d{1,2})?)?$/), percent: z.string().trim().regex(/^(\d{1,3}([.,]\d{1,2})?)?$/),
  base_eur: z.string().trim().regex(/^(\d+([.,]\d{1,2})?)?$/), months: z.string().regex(/^\d{1,2}$/),
  contract_ref: z.string().trim().max(200), valid_from: z.union([z.literal(""), isoDate]), valid_to: z.union([z.literal(""), isoDate]),
});
const cents = (eur: string) => (eur ? String(Math.round(Number(eur.replace(",", ".")) * 100)) : "");
/** Admin : règle de commission (brouillon ; sans effet tant qu'elle n'est pas validée). */
export async function saveCommissionRule(_: State, form: FormData): Promise<State> {
  const p = ruleSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: frenchError("invalid_input") };
  const d = p.data;
  const sb = await supabaseServer();
  const { error } = await sb.rpc("admin_save_commission_rule", {
    p_id: null,
    p_data: { label: d.label, channel: d.channel, kind: d.kind, amount_cents: d.kind === "fixe" ? cents(d.amount_eur) : "",
      percent: d.kind === "pourcentage" ? d.percent.replace(",", ".") : "", base_cents: d.kind === "pourcentage" ? cents(d.base_eur) : "",
      months: d.months, contract_ref: d.contract_ref, valid_from: d.valid_from, valid_to: d.valid_to },
  });
  if (error) return { error: message(error) };
  revalidatePath("/sales/tableau-de-bord");
  return { ok: "Règle enregistrée en brouillon. Elle ne s'applique qu'après validation." };
}

export async function setCommissionRuleState(rule: string, state: "validate" | "archive"): Promise<{ ok: boolean; error?: string }> {
  if (!uuid.safeParse(rule).success || !["validate", "archive"].includes(state)) return { ok: false, error: frenchError("invalid_input") };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("admin_set_commission_rule_state", { p_id: rule, p_state: state });
  revalidatePath("/sales/tableau-de-bord");
  return error ? { ok: false, error: message(error) } : { ok: true };
}
