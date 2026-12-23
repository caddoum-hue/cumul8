import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { Billing } from "../Billing";

// Accès direct à l'abonnement : bouton « S'abonner » de l'accueil et emails de fin d'essai.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion");
  const { data: est } = await sb.from("establishments").select("name, status, trial_ends_at, subscription_status").eq("id", id).maybeSingle();
  if (!est) notFound();
  const { data: me } = await sb.from("memberships").select("role").eq("establishment_id", id).eq("user_id", user.id).is("revoked_at", null).maybeSingle();
  if (me?.role !== "owner") redirect(`/manager/${id}/scan`);
  if (est.status === "draft") redirect(`/manager/${id}`);
  const fin = est.trial_ends_at ? new Date(est.trial_ends_at) : null;
  return (
    <>
      <div className="entete-page">
        <div>
          <p className="kicker"><Link href={`/manager/${id}`}>← Accueil</Link></p>
          <h1>{est.name}</h1>
          {fin && est.subscription_status === "none" && (
            <p className="entete-sous">Essai gratuit {fin < new Date() ? "terminé le" : "jusqu’au"} {fin.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" })}.</p>
          )}
        </div>
      </div>
      <Billing estId={id} returned={false} />
    </>
  );
}
