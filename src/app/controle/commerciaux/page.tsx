import Link from "next/link";
import { FormAction } from "@/components/FormAction";
import { Entete } from "@/components/espace/ui";
import { grantSales } from "@/app/admin/actions";
import { pct } from "@/lib/crm";
import { exigerAdmin } from "../acces";
import { Revoquer } from "./Revoquer";

type Role = { user_id: string; email: string; revoked_at: string | null };
type Ligne = { key: string | null; email: string | null; total: number; contacted: number; replied: number; trial: number; paid: number; overdue: number };

export default async function Page() {
  const { sb, user, porte } = await exigerAdmin("/controle/commerciaux");
  if (porte) return porte;
  await sb.rpc("sales_sync_linked");
  const [roles, dash] = await Promise.all([sb.rpc("admin_list_sales"), sb.rpc("sales_dashboard", { p_user: null, p_include_tests: false })]);
  const lignes = ((dash.data as { by_sales: Ligne[] | null } | null)?.by_sales ?? []);
  const equipe = (roles.data ?? []) as Role[];
  const de = (id: string | null) => lignes.find((l) => l.key === id);
  // Commerciaux déclarés, puis les personnes qui ont des dossiers sans ce rôle (l'administrateur), puis les dossiers sans responsable.
  const personnes = [
    ...equipe.map((r) => ({ id: r.user_id as string | null, nom: r.email, statut: r.revoked_at ? "Révoqué" : "Actif", role: !r.revoked_at })),
    ...lignes.filter((l) => !equipe.some((r) => r.user_id === l.key)).map((l) => ({
      id: l.key, nom: l.key ? l.email ?? "Compte supprimé" : "Sans responsable", statut: l.key === user.id ? "Vous" : l.key ? "Sans rôle commercial" : "À attribuer", role: false,
    })),
  ].sort((x, y) => Number(y.id === user.id) - Number(x.id === user.id) || (de(y.id)?.contacted ?? 0) - (de(x.id)?.contacted ?? 0));
  const erreur = roles.error || dash.error;
  return (
    <>
      <Entete titre="Commerciaux" sous="Qui prospecte, avec quels résultats. Les prospects de test ne comptent pas.">
        <Link className="btn secondaire" href="/sales/tableau-de-bord">Résultats détaillés</Link>
      </Entete>
      {erreur ? <p className="alert err" role="alert">Lecture impossible. Rechargez la page dans un instant.</p> : (
        <div className="ctl-equipe">
          {equipe.length === 0 && <p className="card">Aucun commercial pour le moment. Ajoutez le premier ci-dessous.</p>}
          {personnes.map((p) => {
            const l = de(p.id);
            const chiffres: [string, number, string?][] = [
              ["Prospects", l?.total ?? 0], ["Contactés", l?.contacted ?? 0], ["Réponses", l?.replied ?? 0, pct(l?.replied ?? 0, l?.contacted ?? 0)],
              ["Essais", l?.trial ?? 0], ["Clients payants", l?.paid ?? 0], ["Relances en retard", l?.overdue ?? 0],
            ];
            return (
              <section key={p.id ?? "aucun"} className="card" aria-label={p.nom}>
                <div className="ctl-perso-tete">
                  <h2>{p.nom}</h2><span className={`tag${p.statut === "Actif" || p.statut === "Vous" ? " ok" : ""}`}>{p.statut}</span>
                  {p.id && <div className="ctl-raccourcis">
                    <Link href={`/sales?commercial=${p.id}`}>{p.id === user.id ? "Mes" : "Ses"} prospects</Link>
                    <Link href={`/sales/tableau-de-bord?commercial=${p.id}`}>{p.id === user.id ? "Mes" : "Ses"} résultats</Link>
                    {p.role && <Revoquer id={p.id} email={p.nom} />}
                  </div>}
                </div>
                <dl className="ctl-chiffres">{chiffres.map(([t, n, taux]) => (
                  <div key={t} className={t === "Relances en retard" && n ? "retard" : undefined}><dt>{t}</dt><dd>{n}{taux && l?.contacted ? <small> {taux}</small> : null}</dd></div>
                ))}</dl>
              </section>
            );
          })}
        </div>
      )}
      <section className="card" id="ajouter">
        <h2>Ajouter un commercial</h2>
        <p className="muted">La personne crée d’abord son compte sur getcumul8.com. Elle ne verra que ses propres prospects.</p>
        <FormAction action={grantSales} submit="Donner le rôle commercial" className="">
          <label htmlFor="email">Email d’un compte existant</label>
          <input id="email" name="email" type="email" required />
        </FormAction>
      </section>
    </>
  );
}
