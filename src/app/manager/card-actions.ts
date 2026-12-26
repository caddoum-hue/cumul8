"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";
import { syncAllPending } from "@/lib/wallet/service";

// « Personnaliser ma carte » : gérant de l'établissement ou administrateur Cumul8 (contrôlé en base).

const uuid = z.string().uuid();
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const hexOrAuto = z.union([hex, z.literal("")]);
const ICONS = ["cafe", "snack", "boulangerie", "barber", "restaurant", "autre", "pizza", "glace", "coeur", "fleur", "cupcake", "the", "couronne", "patte"] as const;

export type CardFormState = { error?: string; ok?: string } | undefined;

/** Les cartes déjà dans les téléphones (Apple, Google) sont mises à jour après la réponse. */
function syncWallets() {
  after(async () => {
    try { await syncAllPending(25_000); } catch (e) { console.error("[wallet] design", e); }
  });
}

export async function saveCardDesign(_: CardFormState, form: FormData): Promise<CardFormState> {
  const p = z.object({
    est: uuid,
    name: z.string().trim().min(2).max(80),
    brand: hex, text: hexOrAuto, stamp: hexOrAuto,
    icon: z.enum(ICONS),
    show_name: z.enum(["on", "off"]).default("off"),
    eligible: z.string().trim().min(2).max(120),
    threshold: z.coerce.number().int().min(2).max(50),
    reward: z.string().trim().min(2).max(120),
    conditions: z.string().trim().max(600).default(""),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Vérifiez les champs : nom (2 caractères minimum), achat, cadeau, et un nombre de tampons entre 2 et 50." };
  const d = p.data;
  const sb = await supabaseServer();
  const { data: avant } = await sb.from("programs").select("threshold").eq("establishment_id", d.est).eq("is_current", true).maybeSingle();
  const r1 = await sb.rpc("card_design_update", {
    p_est: d.est, p_name: d.name, p_brand_color: d.brand, p_text_color: d.text, p_stamp_color: d.stamp,
    p_stamp_icon: d.icon, p_show_name: d.show_name === "on",
  });
  if (r1.error) return { error: frenchError(errorCode(r1.error.message)) };
  const r2 = await sb.rpc("update_program", {
    p_est: d.est, p_eligible_purchase: d.eligible, p_threshold: d.threshold, p_reward_label: d.reward, p_conditions: d.conditions,
  });
  if (r2.error) return { error: frenchError(errorCode(r2.error.message)) };
  revalidatePath(`/manager/${d.est}`, "layout");
  syncWallets();
  const affiche = avant && avant.threshold !== d.threshold ? " Si votre affiche est déjà imprimée, vérifiez le nombre de tampons indiqué et réimprimez-la au besoin." : "";
  return { ok: `Carte enregistrée. Les cartes déjà installées dans les téléphones se mettent à jour dans les minutes qui viennent.${affiche}` };
}

const LIMITS = { logo: { mime: "image/png", max: 900_000, prefix: "iVBORw0KGgo" }, banniere: { mime: "image/jpeg", max: 900_000, prefix: "/9j/" } } as const;

/** Enregistre (ou retire, si `dataUrl` est null) le logo ou la photo du bandeau, déjà redimensionnés par le navigateur. */
export async function setCardImage(estId: string, kind: "logo" | "banniere", dataUrl: string | null, width = 0, height = 0): Promise<CardFormState> {
  if (!uuid.safeParse(estId).success || !(kind in LIMITS)) return { error: frenchError("invalid_input") };
  const lim = LIMITS[kind];
  let data: string | null = null;
  if (dataUrl !== null) {
    const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m || m[1] !== lim.mime || !m[2].startsWith(lim.prefix)) return { error: "Format d’image non reconnu. Essayez avec une photo JPG ou PNG." };
    if (m[2].length > lim.max) return { error: "Image trop lourde. Essayez avec une image plus simple." };
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width > 1200 || height > 1200) return { error: frenchError("invalid_input") };
    data = m[2];
  }
  const sb = await supabaseServer();
  const { error } = await sb.rpc("card_image_set", { p_est: estId, p_kind: kind, p_data: data, p_mime: lim.mime, p_width: width || 16, p_height: height || 16 });
  if (error) return { error: frenchError(errorCode(error.message)) };
  revalidatePath(`/manager/${estId}`, "layout");
  syncWallets();
  const what = kind === "logo" ? "Logo" : "Photo";
  return { ok: data ? `${what} enregistré${kind === "logo" ? "" : "e"}.` : `${what} retiré${kind === "logo" ? "" : "e"}.` };
}
