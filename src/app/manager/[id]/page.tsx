import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { FormAction } from "@/components/FormAction";
import { inviteStaff, updateEstablishment, updateProgram } from "../actions";
import { ActivateButton, EventsTable, TeamTable } from "./OwnerWidgets";
import { Dashboard } from "./Dashboard";
import { Billing } from "./Billing";
import { Messages } from "./Messages";

const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }) : "–");

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ du?: string; au?: string; abonnement?: string }> }) {
  const { id } = await params;
  const { du, au, abonnement } = await searchParams;
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion");
  const { data: est } = await sb.from("establishments").select("*").eq("id", id).maybeSingle();
  if (!est) notFound();
  const { data: me } = await sb.from("memberships").select("role").eq("establishment_id", id).eq("user_id", user.id).is("revoked_at", null).maybeSingle();
  if (me?.role !== "owner") redirect(`/manager/${id}/scan`);

  const [{ data: program }, { data: members }, { data: invitations }, { data: events }, cardsCount, rewardsEarned, rewardsUsed] = await Promise.all([
    sb.from("programs").select("*").eq("establishment_id", id).eq("is_current", true).single(),
    sb.from("memberships").select("user_id, role, created_at, revoked_at, profiles(display_name)").eq("establishment_id", id).order("created_at"),
    sb.from("invitations").select("id, email, expires_at, accepted_at, revoked_at").eq("establishment_id", id).order("created_at", { ascending: false }).limit(20),
    sb.from("loyalty_events").select("id, card_id, kind, created_at, reason, reverses_event_id, cooldown_override").eq("establishment_id", id).order("id", { ascending: false }).limit(30),
    sb.from("cards").select("id", { count: "exact", head: true }).eq("establishment_id", id),
    sb.from("rewards").select("id", { count: "exact", head: true }).eq("establishment_id", id).neq("status", "cancelled"),
    sb.from("rewards").select("id", { count: "exact", head: true }).eq("establishment_id", id).eq("status", "redeemed"),
  ]);
  const reversed = new Set((events ?? []).filter((e) => e.reverses_event_id).map((e) => e.reverses_event_id));
  const stampsLocked = (events ?? []).length > 0;

  return (
    <>
      <div className="entete-page">
        <div>
          <p className="kicker" style={{ margin: 0 }}>Espace gérant</p>
          <h1>{est.name}</h1>
        </div>
        <div className="row">
          <Link className="btn succes" href={`/manager/${id}/scan`}>Ouvrir le scanner</Link>
          <Link className="btn secondaire" href={`/manager/${id}/affiche`}>Affiche A5</Link>
          {est.status === "active" && <Link className="btn secondaire" href={`/e/${est.slug}`} target="_blank">Page client</Link>}
        </div>
      </div>

      <section className="card">
        <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>Statut</h2>{est.status === "active" ? <span className="tag ok">● Actif</span> : est.status === "draft" ? <span className="tag accent">Brouillon</span> : <span className="tag">Désactivé</span>}</div>
        {est.status === "draft" ? (
          <>
            <p>Votre programme n’est pas encore ouvert aux clients. L’activation démarre l’essai gratuit de 30 jours. Aucun paiement ne sera demandé automatiquement.</p>
            <ActivateButton estId={id} />
          </>
        ) : (
          <p>
            Programme <strong>{est.status === "active" ? "actif" : "désactivé"}</strong>. Essai jusqu’au <strong>{fmt(est.trial_ends_at)}</strong>.
            {est.trial_ends_at && new Date(est.trial_ends_at) < new Date() && est.subscription_status !== "active" &&
              " Essai terminé : lecture seule (plus de nouveaux tampons, les cadeaux déjà gagnés restent utilisables)."}
          </p>
        )}
        <div className="stat-ligne">
          <span>Cartes créées : <strong>{cardsCount.count ?? 0}</strong></span>
          <span>Cadeaux gagnés : <strong>{rewardsEarned.count ?? 0}</strong></span>
          <span>Cadeaux utilisés : <strong>{rewardsUsed.count ?? 0}</strong></span>
        </div>
      </section>

      {est.status !== "draft" && <Dashboard estId={id} from={du} to={au} />}

      {est.status !== "draft" && <Messages estId={id} name={est.name} reward={program?.reward_label ?? "votre cadeau"} />}

      <section className="card">
        <h2>Programme (version {program?.version})</h2>
        <FormAction action={updateProgram} submit="Enregistrer le programme" className="">
          <input type="hidden" name="est" value={id} />
          <label htmlFor="eligible">Achat qui donne un tampon</label>
          <input id="eligible" name="eligible" defaultValue={program?.eligible_purchase} required maxLength={120} />
          <label htmlFor="threshold">Tampons pour le cadeau</label>
          <input id="threshold" name="threshold" type="number" min={2} max={50} defaultValue={program?.threshold} readOnly={stampsLocked} required />
          <label htmlFor="reward">Cadeau</label>
          <input id="reward" name="reward" defaultValue={program?.reward_label} readOnly={stampsLocked} required maxLength={120} />
          <label htmlFor="conditions">Conditions</label>
          <textarea id="conditions" name="conditions" rows={2} defaultValue={program?.conditions} maxLength={600} />
          {stampsLocked && <p className="small muted">Seuil et cadeau verrouillés : des tampons ont déjà été donnés.</p>}
        </FormAction>
      </section>

      <section className="card">
        <h2>Apparence et sécurité du comptoir</h2>
        <FormAction action={updateEstablishment} submit="Enregistrer" className="">
          <input type="hidden" name="est" value={id} />
          <label htmlFor="name">Nom</label>
          <input id="name" name="name" defaultValue={est.name} required maxLength={80} />
          <label htmlFor="city">Ville</label>
          <input id="city" name="city" defaultValue={est.city ?? ""} maxLength={80} />
          <div className="row">
            <div><label htmlFor="brand">Couleur principale</label><input id="brand" name="brand" type="color" defaultValue={est.brand_color} style={{ width: 80, padding: 2 }} /></div>
            <div><label htmlFor="accent">Couleur secondaire</label><input id="accent" name="accent" type="color" defaultValue={est.accent_color} style={{ width: 80, padding: 2 }} /></div>
          </div>
          <label htmlFor="phrase">Phrase de l’affiche</label>
          <input id="phrase" name="phrase" defaultValue={est.poster_phrase ?? ""} maxLength={160} />
          <label htmlFor="cooldown">Délai minimal entre deux tampons sur une même carte (secondes)</label>
          <input id="cooldown" name="cooldown" type="number" min={0} max={86400} defaultValue={est.scan_cooldown_seconds} />
          <p className="small muted">Évite les doubles scans accidentels. Seul le gérant peut passer outre, avec un motif enregistré.</p>
        </FormAction>
      </section>

      {est.status !== "draft" && <Billing estId={id} returned={abonnement === "retour"} />}

      <section className="card">
        <h2>Équipe</h2>
        <TeamTable estId={id} me={user.id}
          members={(members ?? []).map((m) => ({ user_id: m.user_id, role: m.role, revoked_at: m.revoked_at,
            name: (m.profiles as unknown as { display_name: string | null } | null)?.display_name ?? null }))}
          invitations={invitations ?? []} />
        <FormAction action={inviteStaff} submit="Créer une invitation" className="">
          <input type="hidden" name="est" value={id} />
          <label htmlFor="email">Email de l’employé</label>
          <input id="email" name="email" type="email" required />
          <p className="small muted">L’employé pourra uniquement scanner, ajouter des tampons et remettre les cadeaux.</p>
        </FormAction>
      </section>

      <section className="card">
        <h2>Derniers mouvements</h2>
        <EventsTable estId={id} events={(events ?? []).map((e) => ({ ...e, reversed: reversed.has(e.id) }))} />
      </section>
    </>
  );
}
