import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { FormAction } from "@/components/FormAction";
import { createEstablishment } from "./actions";

export default async function Page() {
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion?suite=/manager");
  const { data: memberships } = await sb
    .from("memberships")
    .select("role, establishment_id, establishments(id, name, city, status)")
    .eq("user_id", user.id)
    .is("revoked_at", null);
  const { data: access } = await sb.rpc("my_platform_access");
  const list = (memberships ?? []) as unknown as { role: string; establishments: { id: string; name: string; city: string | null; status: string } | null }[];

  return (
    <>
      <div className="entete-page"><h1>Mes établissements</h1></div>
      {(access?.admin_flag || access?.sales) && (
        <p className="row">
          {access?.admin_flag && <Link className="btn secondaire" href="/admin">Espace Admin</Link>}
          {access?.sales && <Link className="btn secondaire" href="/sales">Espace Sales</Link>}
        </p>
      )}
      {list.length === 0 && <p className="muted">Aucun établissement pour l’instant. Créez le vôtre ci-dessous, ou demandez une invitation à votre gérant.</p>}
      {list.map((m) => m.establishments && (
        <div key={m.establishments.id} className="card row" style={{ justifyContent: "space-between" }}>
          <div>
            <strong>{m.establishments.name}</strong> <span className="muted">{m.establishments.city}</span>{" "}
            <span className="tag">{m.role === "owner" ? "Gérant" : "Employé"}</span>{" "}
            {m.establishments.status === "draft" && <span className="tag">Non activé</span>}
          </div>
          <div className="row">
            <Link className="btn succes" href={`/manager/${m.establishments.id}/scan`}>Scanner</Link>
            {m.role === "owner" && <Link className="btn secondaire" href={`/manager/${m.establishments.id}`}>Gérer</Link>}
          </div>
        </div>
      ))}

      <h2 style={{ marginTop: 36 }}>Créer un établissement</h2>
      <FormAction action={createEstablishment} submit="Créer l’établissement">
        <label htmlFor="name">Nom de l’établissement</label>
        <input id="name" name="name" required maxLength={80} />
        <label htmlFor="sector">Activité</label>
        <select id="sector" name="sector" defaultValue="cafe">
          <option value="cafe">Coffee shop / café</option><option value="snack">Snack</option>
          <option value="boulangerie">Boulangerie</option><option value="barber">Barbier / coiffure</option>
          <option value="restaurant">Restaurant</option><option value="autre">Autre</option>
        </select>
        <label htmlFor="city">Ville</label>
        <input id="city" name="city" defaultValue="Toulouse" maxLength={80} />
        <label htmlFor="eligible">Achat qui donne un tampon</label>
        <input id="eligible" name="eligible" required placeholder="formule achetée" maxLength={120} />
        <label htmlFor="threshold">Nombre de tampons pour le cadeau</label>
        <input id="threshold" name="threshold" type="number" min={2} max={50} defaultValue={8} required />
        <label htmlFor="reward">Cadeau</label>
        <input id="reward" name="reward" required placeholder="un dessert offert" maxLength={120} />
        <label htmlFor="conditions">Conditions du cadeau (facultatif)</label>
        <textarea id="conditions" name="conditions" rows={2} maxLength={600} placeholder="Ex. valable sur place, non cumulable, non échangeable." />
        <p className="small muted">Le seuil et le cadeau ne pourront plus être modifiés après le premier tampon.</p>
      </FormAction>
    </>
  );
}
