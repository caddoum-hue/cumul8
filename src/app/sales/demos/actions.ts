"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";
import { STAMP_ICONS } from "@/components/StampIcon";
import { DEMO_MODELE_IDS } from "@/lib/demo/modeles";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const schema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  business: z.string().trim().min(2).max(80),
  template: z.enum(DEMO_MODELE_IDS),
  city: z.string().trim().max(80),
  brand: hex, text: hex.or(z.literal("")), stamp: hex.or(z.literal("")),
  icon: z.enum(STAMP_ICONS.map((i) => i.id) as [string, ...string[]]),
  eligible: z.string().trim().min(2).max(120),
  threshold: z.coerce.number().int().min(3).max(20),
  reward: z.string().trim().min(2).max(120),
  conditions: z.string().trim().max(600),
  prospect: z.string().uuid().optional().or(z.literal("")),
  // logo : "keep" = inchangé, "" = retiré, sinon PNG en data URL préparé par le navigateur.
  logo: z.string().max(820_000),
  logo_w: z.coerce.number().int().min(0).max(1200).optional(),
  logo_h: z.coerce.number().int().min(0).max(1200).optional(),
});

type State = { ok?: string; error?: string } | undefined;

export async function saveDemo(_: State, form: FormData): Promise<State> {
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Vérifiez les champs : nom du commerce, cadeau et achat sont obligatoires (3 à 20 tampons)." };
  const d = p.data;
  let logo: string | null = null;
  if (d.logo !== "keep") {
    if (d.logo === "") logo = "";
    else {
      const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(d.logo);
      if (!m) return { error: "Le logo doit être une image (PNG ou JPG)." };
      if (form.get("logo_ok") !== "on") return { error: "Cochez la case confirmant que le commerce a fourni ou autorisé ce logo." };
      logo = m[1];
    }
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("sales_demo_save", {
    p_id: d.id || null, p_business: d.business, p_template: d.template, p_city: d.city,
    p_brand_color: d.brand, p_text_color: d.text, p_stamp_color: d.stamp, p_stamp_icon: d.icon,
    p_show_name: form.get("show_name") === "on", p_eligible: d.eligible, p_threshold: d.threshold,
    p_reward: d.reward, p_conditions: d.conditions, p_prospect: d.prospect || null,
    p_logo: logo, p_logo_width: d.logo_w ?? null, p_logo_height: d.logo_h ?? null,
    p_logo_authorized: form.get("logo_ok") === "on",
  });
  if (error) return { error: frenchError(errorCode(error.message)) };
  revalidatePath("/sales/demos");
  redirect(`/sales/demos?ok=${(data as { id: string }).id}`);
}

export async function setDemoStatus(form: FormData) {
  const id = z.string().uuid().safeParse(form.get("id"));
  const action = z.enum(["revoke", "extend"]).safeParse(form.get("action"));
  if (!id.success || !action.success) return;
  const sb = await supabaseServer();
  await sb.rpc("sales_demo_set_status", { p_id: id.data, p_action: action.data });
  revalidatePath("/sales/demos");
}
