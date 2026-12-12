"use server";
import { z } from "zod";
import { supabasePublic } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";

export async function submitDemoRequest(_: { ok?: string; error?: string } | undefined, form: FormData) {
  const p = z.object({
    business: z.string().trim().min(2).max(120), name: z.string().trim().min(2).max(80),
    contact: z.string().trim().min(5).max(120), sector: z.string().trim().max(40),
  }).safeParse({ business: form.get("business"), name: form.get("name"), contact: form.get("contact"), sector: form.get("sector") ?? "" });
  if (!p.success) return { error: "Merci de remplir le nom du commerce, votre nom et un moyen de contact." };
  const { error } = await supabasePublic().rpc("submit_demo_request", {
    p_business: p.data.business, p_name: p.data.name, p_contact: p.data.contact, p_sector: p.data.sector, p_message: null,
  });
  if (error) return { error: frenchError(errorCode(error.message)) };
  return { ok: "Merci, votre demande est enregistrée. Nous vous recontactons pour fixer un rendez-vous." };
}
