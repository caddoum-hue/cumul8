import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { FormAction } from "@/components/FormAction";
import { inviteStaff, updateEstablishment } from "../actions";
import { Pass } from "@/components/Pass";
import { resolveDesign } from "@/lib/carte/design";
import type { DesignData } from "./carte/page";
import { ActivateButton, EventsTable, TeamTable } from "./OwnerWidgets";
import { Dashboard } from "./Dashboard";
import { Aujourdhui } from "./Aujourdhui";
import { Billing } from "./Billing";
import { Messages } from "./Messages";
import { loadTeam } from "@/lib/team";
import { Etapes } from "@/components/Etapes";
import { billingReady } from "@/lib/billing/server";
import { demarrageTermine, etapesDemarrage } from "@/lib/demarrage";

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

  const [{ data: program }, { data: designData }, team, { data: invitations }, { data: events }, cardsCount, rewardsEarned, rewardsUsed, stampsCount] = await Promise.all([
    sb.from("programs").select("*").eq("establishment_id", id).eq("is_current", true).single(),
    sb.rpc("card_design_get", { p_est: id }),
    loadTeam(sb, id),
    sb.from("invitations").select("id, email, expires_at, accepted_at, revoked_at").eq("establishment_id", id).order("created_at", { ascending: false }).limit(20),
    sb.from("loyalty_events").select("id, card_id, kind, created_at, reason, reverses_event_id, cooldown_override").eq("establishment_id", id).order("id", { ascending: false }).limit(30),
    sb.from("cards").select("id", { count: "exact", head: true }).eq("establishment_id", id),
    sb.from("rewards").select("id", { count: "exact", head: true }).eq("establishment_id", id).neq("status", "cancelled"),
    sb.from("rewards").select("id", { count: "exact", head: true }).eq("establishment_id", id).eq("status", "redeemed"),
    sb.from("loyalty_events").select("id", { count: "exact", head: true }).eq("establishment_id", id).eq("kind", "stamp"),
  ]);
  const reversed = new Set((events ?? []).filter((e) => e.reverses_event_id).map((e) => e.reverses_event_id));
  const design = designData as DesignData | null;

  const demarrage = { status: est.status, designVersion: est.design_version, cartes: cardsCount.count ?? 0, tampons: stampsCount.count ?? 0 };
  const guider = est.status !== "disabled" && !demarrageTermine(demarrage);

  return (
    <>
      <div className="entete-page">
        <div>
          <p className="kicker">Vue d’ensemble</p>
          <h1>{est.name}</h1>
          {est.city && <p className="entete-sous">{est.city}</p>}
        </div>
        <div className="row">
          <Link className="btn succes" href={`/manager/${id}/scan`}>Ouvrir le scanner</Link>
          <Link className="btn secondaire" href={`/manager/${id}/clients`}>Clients</Link>
          <Link className="btn secondaire" href={`/manager/${id}/affiche`}>Affiches et visuels</Link>
          <Link className="btn secondaire" href={`/manager/${id}/comptoir`}>Mode comptoir</Link>
          {est.status === "active" && <Link className="btn secondaire" href={`/e/${est.slug}`} target="_blank">Page client</Link>}
        </div>
      </div>

      {guider && <Etapes etapes={etapesDemarrage(id, demarrage)} activer={<ActivateButton estId={id} />} />}

      <section className="card">
        <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>Statut</h2>{est.status === "active" ? <span className="tag ok">● Actif</span> : est.status === "draft" ? <span className="tag accent">Brouillon</span> : <span className="tag">Désactivé</span>}</div>
        {est.status === "draft" ? (
          <p>Votre programme n’est pas encore ouvert aux clients. L’activation (étape 3) démarre l’essai gratuit de 30 jours. Aucun paiement ne sera demandé automatiquement.</p>
        ) : (
          <>
          <p>
            Programme <strong>{est.status === "active" ? "actif" : "désactivé"}</strong>. Essai jusqu’au <strong>{fmt(est.trial_ends_at)}</strong>.
            {est.trial_ends_at && new Date(est.trial_ends_at) < new Date() && est.subscription_status !== "active" &&
              " Essai terminé : lecture seule (plus de nouveaux tampons, les cadeaux déjà gagnés restent utilisables)."}
          </p>
          {est.status === "active" && billingReady() && (
            <Link className={`btn compact${est.subscription_status === "none" ? "" : " secondaire"}`} href={`/manager/${id}/abonnement`} data-testid="sabonner">
              {est.subscription_status === "none" ? "S’abonner" : "Mon abonnement"}
            </Link>
          )}
          </>
        )}
        <div className="stat-ligne">
          <span>Cartes créées : <strong>{cardsCount.count ?? 0}</strong></span>
          <span>Cadeaux gagnés : <strong>{rewardsEarned.count ?? 0}</strong></span>
          <span>Cadeaux utilisés : <strong>{rewardsUsed.count ?? 0}</strong></span>
        </div>
      </section>

      {est.status !== "draft" && <Aujourdhui estId={id} />}

      {est.status !== "draft" && <Dashboard estId={id} from={du} to={au} />}

      {est.status !== "draft" && <Messages estId={id} name={est.name} reward={program?.reward_label ?? "votre cadeau"} threshold={program?.threshold ?? 8} reviewUrl={est.google_review_url ?? null} address={est.address ?? null} proximityText={est.proximity_text ?? null} />}

      <section className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Votre carte</h2>
          <Link className="btn" href={`/manager/${id}/carte`} data-testid="personnaliser">Personnaliser ma carte</Link>
        </div>
        <div className="carte-resume">
          <Pass name={est.name} color={est.brand_color} sector={est.sector} count={Math.min(3, (program?.threshold ?? 8) - 1)} threshold={program?.threshold ?? 8}
            reward={program?.reward_label ?? ""} animate={false} design={design ? resolveDesign(design) : undefined} />
          <div>
            <p style={{ marginTop: 0 }}><strong>{program?.threshold} × {program?.eligible_purchase}</strong> : {program?.reward_label}</p>
            {program?.conditions && <p className="small muted">{program.conditions}</p>}
            <p className="small muted">Logo, photo, couleurs, dessin des tampons, cadeau : tout se règle dans « Personnaliser ma carte », avec un aperçu iPhone et Android. Les cartes déjà installées se mettent à jour toutes seules.</p>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Établissement et comptoir</h2>
        <FormAction action={updateEstablishment} submit="Enregistrer" className="">
          <input type="hidden" name="est" value={id} />
          <input type="hidden" name="name" value={est.name} />
          <input type="hidden" name="brand" value={est.brand_color} />
          <input type="hidden" name="accent" value={est.accent_color} />
          <label htmlFor="city">Ville</label>
          <input id="city" name="city" defaultValue={est.city ?? ""} maxLength={80} />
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
          members={team.members}
          invitations={invitations ?? []} />
        {team.error && <p className="alert err">Impossible de charger l’équipe pour le moment. Rechargez la page.</p>}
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
