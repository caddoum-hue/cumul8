import "server-only";
import { notFound, redirect } from "next/navigation";
import { accesPlateforme } from "@/lib/plateforme";

/** Accès Sales (commercial actif) ou Admin (MFA). Chaque fonction en base revérifie. */
export async function requireSales(next = "/sales") {
  const { sb, user, acces } = await accesPlateforme();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(next)}`);
  if (!acces.sales && !acces.admin) {
    // Administrateur dont la session n'a pas encore passé la vérification en deux étapes : on la lui demande.
    if (acces.admin_flag) redirect("/controle");
    notFound();
  }
  return { sb, user, isAdmin: acces.admin };
}

export const PROSPECT_COLUMNS =
  "id, business_name, sector, city, district, address, postal_code, latitude, longitude, website, instagram, phone, email, contact_name, contact, data_source, source_url, verified_on, potential, potential_reason, route, source, stage, do_not_contact, opposed_at, objections, notes, next_action, next_action_on, demo_url, last_interaction_at, furthest_rank, assigned_to, attribution_locked_at, created_at, updated_at, message_variant, lost_reason, is_test, establishment_id";
