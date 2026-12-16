import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import type { PublicEstablishment } from "@/lib/types";
import { CardEditor } from "./CardEditor";

export type DesignData = PublicEstablishment & { status: string; stamp_icon_raw: string | null; is_owner: boolean; threshold_locked: boolean };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user } = await currentUser();
  if (!user) redirect(`/connexion?suite=/manager/${id}/carte`);
  // Gérant de l'établissement, ou administrateur Cumul8 (contrôlé en base).
  const { data, error } = await sb.rpc("card_design_get", { p_est: id });
  if (error || !data) notFound();
  const d = data as DesignData;
  const back = d.is_owner ? `/manager/${id}` : "/admin";
  return (
    <>
      <div className="entete-page">
        <div>
          <p className="kicker" style={{ margin: 0 }}><Link href={back}>← {d.is_owner ? "Espace gérant" : "Admin"}</Link></p>
          <h1>Personnaliser ma carte</h1>
          <p className="muted" style={{ margin: 0 }}>{d.name} · Les changements s’appliquent aussi aux cartes déjà installées dans les téléphones.</p>
        </div>
      </div>
      <CardEditor d={d} />
    </>
  );
}
