import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import { AddStaffForm, PairingBox, RemoveButton } from "./ComptoirForms";

type State = {
  staff: { id: string; label: string; created_at: string; stamps_30d: number; rewards_30d: number }[];
  devices: { id: string; label: string; created_at: string; last_seen_at: string | null }[];
};

const date = (iso: string | null) => iso ? new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "jamais";

// Mode comptoir : une tablette partagée au comptoir, un code à 4 chiffres par employé.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion");
  const { data: est } = await sb.from("establishments").select("id, name").eq("id", id).maybeSingle();
  if (!est) notFound();
  const { data, error } = await sb.rpc("owner_counter_state", { p_est: id });
  if (error) {
    if (error.message.includes("forbidden")) notFound();
    return <p className="alert info">Le mode comptoir n’est pas encore disponible sur ce serveur.</p>;
  }
  const s = data as State;
  const url = `${SITE_URL.replace(/^https?:\/\//, "")}/comptoir`;
  return (
    <div className="comptoir-gestion" data-testid="comptoir-gestion">
      <div className="entete-page">
        <div>
          <p className="kicker" style={{ margin: 0 }}>{est.name}</p>
          <h1>Mode comptoir</h1>
          <p className="muted">Une tablette posée au comptoir, partagée par l’équipe. Chaque employé tape son code à 4 chiffres : vous savez qui a donné chaque tampon et chaque cadeau. La tablette n’ouvre jamais votre espace gérant.</p>
        </div>
      </div>

      <section className="card">
        <h2>1. Les codes de votre équipe</h2>
        <p className="small muted">Pas de compte ni d’email à créer : un prénom et 4 chiffres suffisent. Retirez le code d’un employé qui part.</p>
        {s.staff.length > 0 ? (
          <div className="table-defile">
            <table data-testid="comptoir-equipe">
              <thead><tr><th>Employé</th><th>Tampons (30 j)</th><th>Cadeaux remis (30 j)</th><th></th></tr></thead>
              <tbody>
                {s.staff.map((m) => (
                  <tr key={m.id}>
                    <td>{m.label}</td><td>{m.stamps_30d}</td><td>{m.rewards_30d}</td>
                    <td><RemoveButton estId={id} kind="staff" id={m.id} label={`Retirer le code de ${m.label}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="alert info">Aucun code pour l’instant. Ajoutez au moins un employé (vous compris) avant d’utiliser la tablette.</p>}
        <AddStaffForm estId={id} />
      </section>

      <section className="card">
        <h2>2. Relier la tablette</h2>
        <PairingBox estId={id} url={url} />
      </section>

      <section className="card">
        <h2>Tablettes reliées</h2>
        {s.devices.length > 0 ? (
          <ul className="comptoir-appareils" data-testid="comptoir-appareils">
            {s.devices.map((d) => (
              <li key={d.id}>
                <div><strong>{d.label}</strong><br /><span className="small muted">Reliée le {date(d.created_at)} · dernière activité {date(d.last_seen_at)}</span></div>
                <RemoveButton estId={id} kind="device" id={d.id} label="Délier" />
              </li>
            ))}
          </ul>
        ) : <p className="small muted">Aucune tablette reliée.</p>}
        <p className="small muted">Tablette perdue ou volée ? Déliez-la : elle ne pourra plus rien faire, même avec un code employé.</p>
      </section>
    </div>
  );
}
