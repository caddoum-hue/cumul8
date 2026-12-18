import "server-only";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";

/** Commercial (rôle Sales actif) ou administrateur Cumul8. Chaque fonction en base revérifie. */
export async function requireSales(suite: string) {
  const { sb, user } = await currentUser();
  if (!user) redirect(`/connexion?suite=${suite}`);
  const { data: access } = await sb.rpc("my_platform_access");
  if (!access?.sales && !access?.admin) notFound();
  return { sb, user, isAdmin: Boolean(access?.admin) };
}

export async function myProspects(sb: Awaited<ReturnType<typeof requireSales>>["sb"], userId: string) {
  const { data } = await sb.from("prospects").select("id, business_name, city").eq("assigned_to", userId).eq("do_not_contact", false).order("business_name");
  return data ?? [];
}
