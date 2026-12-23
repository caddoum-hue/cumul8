import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { chargerMembre } from "../espace";
import { Scanner } from "./Scanner";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role, est } = await chargerMembre(id);
  if (!user) redirect("/connexion");
  if (!role || !est) notFound();
  return (
    <>
      <Scanner estId={id} estName={est.name} isOwner={role === "owner"} />
      {role === "owner" && (
        <p className="small muted" style={{ maxWidth: 520, margin: "16px auto 0", textAlign: "center" }}>
          Une tablette partagée au comptoir ? <Link href={`/manager/${id}/comptoir`}>Passez en mode comptoir</Link> : un code à 4 chiffres par employé, sans accès à votre espace.
        </p>
      )}
    </>
  );
}
