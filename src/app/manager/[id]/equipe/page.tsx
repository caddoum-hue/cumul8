import Link from "next/link";
import { FormAction } from "@/components/FormAction";
import { Entete } from "@/components/espace/ui";
import { loadTeam } from "@/lib/team";
import { inviteStaff } from "../../actions";
import { exigerGerant } from "../espace";
import { TeamTable } from "../OwnerWidgets";
import { OngletsEquipe } from "./OngletsEquipe";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user } = await exigerGerant(id);
  const [team, { data: invitations }] = await Promise.all([
    loadTeam(sb, id),
    sb.from("invitations").select("id, email, expires_at, accepted_at, revoked_at").eq("establishment_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  return (
    <>
      <Entete titre="Mon équipe" sous="Vos employés scannent et remettent les récompenses. Ils ne voient ni vos chiffres, ni vos réglages." />
      <OngletsEquipe id={id} actif="equipe" />
      <div className="g-deux">
        <section className="card">
          <h2>Équipe</h2>
          {team.error ? <p className="alert err">Impossible de charger l’équipe pour le moment. Rechargez la page.</p>
            : <TeamTable estId={id} me={user.id} members={team.members} invitations={invitations ?? []} />}
        </section>
        <section className="card">
          <h2>Inviter un employé</h2>
          <FormAction action={inviteStaff} submit="Créer une invitation" className="">
            <input type="hidden" name="est" value={id} />
            <label htmlFor="email">Email de l’employé</label>
            <input id="email" name="email" type="email" required placeholder="lea@exemple.fr" />
            <p className="small muted">Il reçoit un lien valable 7 jours. Il pourra uniquement scanner, ajouter des tampons et remettre les cadeaux.</p>
          </FormAction>
          <p className="small muted" style={{ marginTop: 18 }}>Une seule tablette pour toute l’équipe ? Le <Link href={`/manager/${id}/comptoir`}>mode comptoir</Link> évite de créer des comptes.</p>
        </section>
      </div>
    </>
  );
}
