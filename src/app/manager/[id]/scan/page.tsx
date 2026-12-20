import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { Scanner } from "./Scanner";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion");
  const { data: me } = await sb.from("memberships").select("role").eq("establishment_id", id).eq("user_id", user.id).is("revoked_at", null).maybeSingle();
  const { data: est } = await sb.from("establishments").select("id, name, status").eq("id", id).maybeSingle();
  if (!me || !est) notFound();
  return (
    <>
      <Scanner estId={id} estName={est.name} isOwner={me.role === "owner"} />
      {me.role === "owner" && (
        <p className="small muted" style={{ maxWidth: 520, margin: "16px auto 0", textAlign: "center" }}>
          Une tablette partagée au comptoir ? <Link href={`/manager/${id}/comptoir`}>Passez en mode comptoir</Link> : un code à 4 chiffres par employé, sans accès à votre espace.
        </p>
      )}
    </>
  );
}
