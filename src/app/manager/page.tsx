import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { FormAction } from "@/components/FormAction";
import { Etapes } from "@/components/Etapes";
import { etapesDemarrage } from "@/lib/demarrage";
import { createEstablishment } from "./actions";

export default async function Page() {
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion?suite=/manager");
  const { data: memberships } = await sb
    .from("memberships")
    .select("role, establishment_id, establishments(id, name, city, status, brand_color)")
    .eq("user_id", user.id)
    .is("revoked_at", null);
  const { data: access } = await sb.rpc("my_platform_access");
  const list = (memberships ?? []) as unknown as { role: string; establishments: { id: string; name: string; city: string | null; status: string; brand_color: string | null } | null }[];

  return (
    <>
      <div className="entete-page">
        <div>
          <p className="kicker">Espace gérant</p>
          <h1>Mes établissements</h1>
          <p className="entete-sous">Scannez au comptoir, suivez vos habitués et réglez votre carte.</p>
        </div>
        {(access?.admin_flag || access?.sales) && (
          <div className="row">
            {access?.admin_flag && <Link className="btn secondaire" href="/admin">Espace Admin</Link>}
            {access?.sales && <Link className="btn secondaire" href="/sales">Espace Sales</Link>}
          </div>
        )}
      </div>
      {list.length === 0 && (
        <div className="card vide-etat">
          <strong>Aucun établissement pour l’instant.</strong>
          <p className="muted">Créez le vôtre ci-dessous en une minute, ou demandez une invitation à votre gérant.</p>
        </div>
      )}
      <div className="etab-liste">
        {list.map((m) => m.establishments && (
          <div key={m.establishments.id} className="card etab">
            <span className="etab-avatar" style={{ background: m.establishments.brand_color ?? "var(--bleu)" }} aria-hidden="true">
              {m.establishments.name.trim().charAt(0).toUpperCase()}
            </span>
            <div className="etab-infos">
              <strong>{m.establishments.name}</strong>
              <span className="row" style={{ gap: 6 }}>
                {m.establishments.city && <span className="muted small">{m.establishments.city}</span>}
                <span className="tag">{m.role === "owner" ? "Gérant" : "Employé"}</span>
                {m.establishments.status === "draft" && <span className="tag accent">Non activé</span>}
                {m.establishments.status === "active" && <span className="tag ok">● Actif</span>}
              </span>
            </div>
            <div className="row etab-actions">
              <Link className="btn succes" href={`/manager/${m.establishments.id}/scan`}>Scanner</Link>
              {m.role === "owner" && <Link className="btn secondaire" href={`/manager/${m.establishments.id}`}>Gérer</Link>}
            </div>
          </div>
        ))}
      </div>

      <FormAction action={createEstablishment} submit="Créer l’établissement" className="card form-creer">
        <h2>Créer un établissement</h2>
        <p className="muted small" style={{ marginTop: -4 }}>Vous pourrez ensuite personnaliser la carte (logo, couleurs, tampons) avec un aperçu iPhone et Android.</p>
        <div className="form-grille">
          <div>
            <label htmlFor="name">Nom de l’établissement</label>
            <input id="name" name="name" required maxLength={80} placeholder="Café Moka" />
          </div>
          <div>
            <label htmlFor="sector">Activité</label>
            <select id="sector" name="sector" defaultValue="cafe">
              <option value="cafe">Coffee shop / café</option><option value="snack">Snack</option>
              <option value="boulangerie">Boulangerie</option><option value="barber">Barbier / coiffure</option>
              <option value="restaurant">Restaurant</option><option value="autre">Autre</option>
            </select>
          </div>
          <div>
            <label htmlFor="city">Ville</label>
            <input id="city" name="city" maxLength={80} placeholder="Toulouse" />
          </div>
          <div>
            <label htmlFor="eligible">Achat qui donne un tampon</label>
            <input id="eligible" name="eligible" required placeholder="formule achetée" maxLength={120} />
          </div>
          <div>
            <label htmlFor="threshold">Nombre de tampons pour le cadeau</label>
            <input id="threshold" name="threshold" type="number" min={2} max={50} defaultValue={8} required />
          </div>
          <div>
            <label htmlFor="reward">Cadeau</label>
            <input id="reward" name="reward" required placeholder="un dessert offert" maxLength={120} />
          </div>
          <div className="plein">
            <label htmlFor="conditions">Conditions du cadeau (facultatif)</label>
            <textarea id="conditions" name="conditions" rows={2} maxLength={600} placeholder="Ex. valable sur place, non cumulable, non échangeable." />
          </div>
        </div>
        <p className="small muted">Le nombre de tampons ne pourra plus changer après le premier tampon. Le cadeau, lui, reste modifiable.</p>
      </FormAction>
      {list.length === 0 && <Etapes etapes={etapesDemarrage(null, null)} />}
    </>
  );
}
