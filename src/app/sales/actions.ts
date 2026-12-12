"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";

const schema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  business: z.string().trim().min(2).max(120),
  sector: z.string().trim().max(40), city: z.string().trim().max(80),
  contact_name: z.string().trim().max(80), contact: z.string().trim().max(120),
  source: z.enum(["terrain", "site", "recommandation", "autre"]),
  stage: z.enum(["a_contacter", "demo", "pilote", "payant_verifie", "perdu"]),
  notes: z.string().trim().max(2000), next_action: z.string().trim().max(200),
  next_action_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function saveProspect(_: { ok?: string; error?: string } | undefined, form: FormData) {
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Vérifiez les champs (nom du commerce obligatoire)." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("sales_upsert_prospect", {
    p_id: p.data.id || null, p_business: p.data.business, p_sector: p.data.sector, p_city: p.data.city,
    p_contact_name: p.data.contact_name, p_contact: p.data.contact, p_source: p.data.source,
    p_do_not_contact: form.get("do_not_contact") === "on", p_stage: p.data.stage, p_notes: p.data.notes,
    p_next_action: p.data.next_action, p_next_action_on: p.data.next_action_on || null,
  });
  revalidatePath("/sales");
  if (error) return { error: frenchError(errorCode(error.message)) };
  return { ok: "Enregistré." };
}
