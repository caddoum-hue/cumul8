"use server";
import { z } from "zod";
import { supabasePublic } from "@/lib/supabase/server";
import { errorCode, frenchError } from "@/lib/errors";

export async function submitDemoRequest(_: { ok?: string; error?: string } | undefined, form: FormData) {
  const p = z.object({
    business: z.string().trim().min(2).max(120), name: z.string().trim().max(80),
    contact: z.string().trim().min(5).max(120), sector: z.string().trim().max(40),
    // « apercu » : aperçu personnalisé gratuit de la carte (formulaire court, nom facultatif) ; sinon démo en visio.
    kind: z.enum(["demo", "apercu"]), city: z.string().trim().max(80), link: z.string().trim().max(200), logoOk: z.boolean(),
  }).safeParse({
    business: form.get("business"), name: form.get("name") ?? "", contact: form.get("contact"), sector: form.get("sector") ?? "",
    kind: form.get("kind") === "apercu" ? "apercu" : "demo", city: form.get("city") ?? "", link: form.get("link") ?? "",
    logoOk: form.get("logo_ok") === "on",
  });
  if (!p.success) return { error: "Merci de remplir le nom du commerce et un moyen de contact." };
  const d = p.data;
  const apercu = d.kind === "apercu";
  if (apercu && d.link.length < 3) return { error: "Indiquez l’Instagram ou le site du commerce : on s’en sert pour préparer la maquette." };
  if (!apercu && d.name.length < 2) return { error: "Merci d’indiquer votre nom." };
  // La table exige un nom de contact : « Non précisé » quand le formulaire court l'a laissé vide.
  const nom = d.name.length >= 2 ? d.name : "Non précisé";
  // Sans changer la base : le type de demande est lisible dans « activité » (vue Admin), le détail va dans « message ».
  const sector = (apercu ? `Aperçu · ${d.sector || "à préciser"}` : d.sector).slice(0, 40);
  const message = apercu
    ? [`Demande : aperçu personnalisé gratuit`, d.city && `Ville : ${d.city}`, d.link && `Instagram ou site : ${d.link}`,
      `Logo : ${d.logoOk ? "utilisation autorisée pour l’aperçu" : "non autorisé, aperçu sans logo"}`].filter(Boolean).join("\n")
    : null;
  const { error } = await supabasePublic().rpc("submit_demo_request", {
    p_business: d.business, p_name: nom, p_contact: d.contact, p_sector: sector, p_message: message,
  });
  if (error) return { error: frenchError(errorCode(error.message)) };
  return {
    ok: apercu
      ? "Merci ! On prépare l’aperçu de votre carte et on vous l’envoie sous 48 h ouvrées. Aucun compte n’est créé sans votre accord."
      : "Merci, votre demande est enregistrée. Nous vous recontactons pour fixer un rendez-vous.",
  };
}
