import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { Ico } from "@/components/espace/Ico";
import { Entete } from "@/components/espace/ui";
import { NouveauCommerce } from "./NouveauCommerce";

type Commerce = { id: string; name: string; city: string | null; status: string; brand_color: string | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ liste?: string; nouveau?: string }> }) {
  const sp = await searchParams;
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion?suite=/manager");
  const [{ data: memberships }, { data: access }, { data: profil }] = await Promise.all([
    sb.from("memberships").select("role, establishment_id, establishments(id, name, city, status, brand_color)").eq("user_id", user.id).is("revoked_at", null),
    sb.rpc("my_platform_access"),
    sb.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
  ]);
  const list = ((memberships ?? []) as unknown as { role: string; establishments: Commerce | null }[]).filter((m) => m.establishments);
  const interne = Boolean(access?.admin_flag || access?.sales);

  // Un seul commerce : on arrive directement au bon endroit (tableau de bord du gérant, scanner de l'employé).
  if (list.length === 1 && !interne && !sp.liste && !sp.nouveau) {
    redirect(`/manager/${list[0].establishments!.id}${list[0].role === "owner" ? "" : "/scan"}`);
  }

  const acces = interne && (
    <div className="g-entete-actions">
      {access?.admin_flag && <Link className="btn" href="/controle">Centre de contrôle</Link>}
      {access?.sales && !access.admin_flag && <Link className="btn secondaire" href="/sales">Espace Sales</Link>}
    </div>
  );

  if (list.length === 0 || sp.nouveau) {
    const prenom = profil?.display_name as string | null;
    return (
      <>
        <Entete titre={list.length === 0 ? `Bienvenue${prenom ? ` ${prenom}` : ""} !` : "Nouvel établissement"}
          sous={list.length === 0 ? "Créons votre carte de fidélité. Une minute suffit, et tout reste modifiable tant qu’aucun tampon n’est donné." : "Chaque établissement a sa carte, son équipe et son abonnement."}>
          {acces || (list.length > 0 && <Link className="btn secondaire" href="/manager?liste=1">Retour</Link>)}
        </Entete>
        <NouveauCommerce />
        {list.length === 0 && <p className="small muted" style={{ textAlign: "center" }}>Vous êtes employé ? Ouvrez plutôt le lien d’invitation envoyé par votre gérant.</p>}
      </>
    );
  }

  return (
    <>
      <Entete titre="Mes établissements">{acces}</Entete>
      <div className="etab-liste">
        {list.map(({ role, establishments: e }) => e && (
          <div key={e.id} className="card etab">
            <span className="etab-avatar" style={{ background: e.brand_color ?? "var(--bleu)" }} aria-hidden="true">{e.name.trim().charAt(0).toUpperCase()}</span>
            <div className="etab-infos">
              <strong>{e.name}</strong>
              <span className="row" style={{ gap: 6 }}>
                {e.city && <span className="muted small">{e.city}</span>}
                <span className="tag">{role === "owner" ? "Gérant" : "Employé"}</span>
                {e.status === "draft" && <span className="tag accent">Non activé</span>}
                {e.status === "active" && <span className="tag ok">● Actif</span>}
              </span>
            </div>
            <div className="row etab-actions">
              <Link className="btn g-scan-btn" href={`/manager/${e.id}/scan`}><Ico n="scanner" stroke={2} />Scanner</Link>
              {role === "owner" && <Link className="btn secondaire" href={`/manager/${e.id}`}>Gérer</Link>}
            </div>
          </div>
        ))}
      </div>
      {(interne || list.some((m) => m.role === "owner")) && <p style={{ marginTop: 18 }}><Link className="btn secondaire" href="/manager?nouveau=1">Ajouter un établissement</Link></p>}
    </>
  );
}
