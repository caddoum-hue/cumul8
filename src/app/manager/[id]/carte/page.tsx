import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { Entete } from "@/components/espace/ui";
import type { PublicEstablishment } from "@/lib/types";
import { chargerMembre } from "../espace";
import { CardEditor } from "./CardEditor";

export type DesignData = PublicEstablishment & { status: string; stamp_icon_raw: string | null; is_owner: boolean; balances: Record<string, number> };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user } = await currentUser();
  if (!user) redirect(`/connexion?suite=/manager/${id}/carte`);
  // Gérant de l'établissement, ou administrateur Cumul8 (contrôlé en base).
  const { data, error } = await sb.rpc("card_design_get", { p_est: id });
  if (error || !data) { if ((await chargerMembre(id)).role === "staff") redirect(`/manager/${id}/scan`); notFound(); }
  const d = data as DesignData;
  return (
    <>
      <Entete titre={d.is_owner ? "Ma carte" : "Personnaliser la carte"} sous={`${d.name}. Les changements s’appliquent aussi aux cartes déjà installées dans les téléphones.`}>
        {!d.is_owner && <Link className="btn secondaire compact" href="/admin">Retour à l’Admin</Link>}
      </Entete>
      <CardEditor d={d} />
    </>
  );
}
