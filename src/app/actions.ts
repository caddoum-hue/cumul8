"use server";
import { z } from "zod";
import { supabasePublic } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";

export async function submitDemoRequest(_: { ok?: string; error?: string } | undefined, form: FormData) {
  const p = z.object({
    business: z.string().trim().min(2).max(120), name: z.string().trim().min(2).max(80),
    contact: z.string().trim().min(5).max(120), sector: z.string().trim().max(40),
    // « apercu » : aperçu personnalisé gratuit de la carte ; sinon démo en visio.
    kind: z.enum(["demo", "apercu"]), city: z.string().trim().max(80), link: z.string().trim().max(200), logoOk: z.boolean(),
  }).safeParse({
    business: form.get("business"), name: form.get("name"), contact: form.get("contact"), sector: form.get("sector") ?? "",
    kind: form.get("kind") === "apercu" ? "apercu" : "demo", city: form.get("city") ?? "", link: form.get("link") ?? "",
    logoOk: form.get("logo_ok") === "on",
  });
  if (!p.success) return { error: "Merci de remplir le nom du commerce, votre nom et un moyen de contact." };
  const d = p.data;
  const apercu = d.kind === "apercu";
  // Sans changer la base : le type de demande est lisible dans « activité » (vue Admin), le détail va dans « message ».
  const sector = (apercu ? `Aperçu · ${d.sector || "à préciser"}` : d.sector).slice(0, 40);
  const message = apercu
    ? [`Demande : aperçu personnalisé gratuit`, d.city && `Ville : ${d.city}`, d.link && `Instagram ou site : ${d.link}`,
      `Logo : ${d.logoOk ? "utilisation autorisée pour l’aperçu" : "non autorisé, aperçu sans logo"}`].filter(Boolean).join("\n")
    : null;
  const { error } = await supabasePublic().rpc("submit_demo_request", {
    p_business: d.business, p_name: d.name, p_contact: d.contact, p_sector: sector, p_message: message,
  });
  if (error) return { error: frenchError(errorCode(error.message)) };
  return {
    ok: apercu
      ? "Merci ! On prépare l’aperçu de votre carte et on vous l’envoie sous 48 h ouvrées. Aucun compte n’est créé sans votre accord."
      : "Merci, votre demande est enregistrée. Nous vous recontactons pour fixer un rendez-vous.",
  };
}
