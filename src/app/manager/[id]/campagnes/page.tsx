import { SousOnglets, Entete, EtatVide } from "@/components/espace/ui";
import { appleReady, googleReady } from "@/lib/wallet/config";
import { GROUPS } from "../groupes";
import { exigerGerant } from "../espace";
import { AutoSettingsForm, CancelScheduledButton, LocationForm, PromoForm, ReviewUrlForm, type Settings } from "./MessagesForms";

type Data = {
  settings: Settings;
  recipients: number;
  groups?: Record<string, number>;
  birthdays_known?: number;
  quota: { last_24h: number; last_7d: number; next_at: string | null };
  sent_30d: Record<string, number>;
  impact_auto?: { sent: number; returned: number };
  scheduled?: { id: string; body: string; audience: string; scheduled_for: string }[];
  promos: { body: string; created_at: string; recipients: number; audience?: string; returned?: number; window_done?: boolean }[];
};

const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const ONGLETS = [["envoyer", "Envoyer"], ["automatiques", "Automatiques"], ["proximite", "Proximité"], ["avis", "Avis Google"]] as const;

/** Campagnes et relances : messages envoyés sur les cartes Apple Wallet et Google Wallet, un sujet par onglet. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ onglet?: string; groupe?: string }> }) {
  const { id: estId } = await params;
  const sp = await searchParams;
  const onglet = ONGLETS.some(([k]) => k === sp.onglet) ? sp.onglet! : "envoyer";
  const groupe = GROUPS.some((g) => g.key === sp.groupe) ? sp.groupe! : "all";
  const { sb, est } = await exigerGerant(estId);
  const name = est.name as string;
  const entete = <Entete titre="Campagnes et relances" sous="Vos messages arrivent en notification sur le téléphone des clients qui ont mis votre carte dans Apple Wallet ou Google Wallet." />;
  if (est.status === "draft") {
    return <>{entete}<section className="card"><EtatVide titre="Bientôt, un message à tous vos habitués" texte="Ouvrez d’abord votre programme. Dès qu’un client aura votre carte dans son téléphone, vous pourrez lui écrire d’ici." lien={`/manager/${estId}`} bouton="Voir mes étapes" /></section></>;
  }
  const [{ data, error }, { data: program }] = await Promise.all([
    sb.rpc("owner_wallet_messages", { p_est: estId }),
    sb.from("programs").select("reward_label, threshold").eq("establishment_id", estId).eq("is_current", true).maybeSingle(),
  ]);
  if (error || !data) return <>{entete}<p className="alert err">Vos messages ne s’affichent pas pour le moment. Rechargez la page dans un instant.</p></>;
  const d = data as Data;
  const walletOn = appleReady() || googleReady();
  const autoSent = Object.values(d.sent_30d).reduce((a, b) => a + b, 0);
  const groupLabel = (k?: string) => GROUPS.find((g) => g.key === (k ?? "all"))?.label ?? "Tous";
  const blocked = d.quota.next_at !== null;
  const hint = !walletOn
    ? "Les notifications partiront dès que les cartes Apple Wallet et Google Wallet seront ouvertes sur Cumul8."
    : d.recipients === 0
      ? "Personne n’a encore ajouté votre carte à son Wallet. Invitez vos clients à appuyer sur « Ajouter à Apple Wallet » ou « Google Wallet » depuis leur carte."
      : blocked
        ? `Limite atteinte (1 message par jour, 3 par semaine). Prochain envoi possible ${fmt(d.quota.next_at!)}.`
        : `${3 - d.quota.last_7d} envoi${3 - d.quota.last_7d > 1 ? "s" : ""} restant${3 - d.quota.last_7d > 1 ? "s" : ""} cette semaine.`;
  const reward = program?.reward_label ?? "votre cadeau", threshold = program?.threshold ?? 8;
  return (
    <>
      {entete}
      <SousOnglets label="Campagnes" items={ONGLETS.map(([k, l]) => ({ href: `/manager/${estId}/campagnes${k === "envoyer" ? "" : `?onglet=${k}`}`, label: l, actif: k === onglet, testId: `camp-${k}` }))} />
      <div className="g-bandeau-chiffres">
        <span><b data-testid="msg-recipients">{d.recipients}</b> client{d.recipients > 1 ? "s" : ""} joignable{d.recipients > 1 ? "s" : ""}</span>
        <span><b>{autoSent}</b> message{autoSent > 1 ? "s" : ""} automatique{autoSent > 1 ? "s" : ""} en 30 jours</span>
        {d.impact_auto && d.impact_auto.sent > 0 && <span title="Clients qui ont eu au moins un tampon dans les 7 jours après le message"><b data-testid="msg-impact">{d.impact_auto.returned} / {d.impact_auto.sent}</b> revenus sous 7 jours après un message automatique</span>}
      </div>
      <section className="card" id="messages">
      {onglet === "envoyer" && <>
      <h2>Envoyer un message</h2>
      <p className="small muted" style={{ marginTop: 0 }}>Une promo, une nouveauté, un horaire exceptionnel… Court et utile : un message qui lasse fait supprimer la carte.</p>
      <PromoForm estId={estId} name={name} initial={groupe} groups={d.groups ?? { all: d.recipients }} disabled={!walletOn || d.recipients === 0 || blocked} hint={hint} />
      {(d.scheduled ?? []).length > 0 && (
        <div style={{ marginTop: 16 }} data-testid="programmes">
          <h4 style={{ margin: "0 0 6px" }}>Programmés</h4>
          <ul className="auj-actions">
            {d.scheduled!.map((m) => (
              <li key={m.id}>
                <span><strong>{new Date(m.scheduled_for).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" })}</strong> · {groupLabel(m.audience)} · {m.body}</span>
                <CancelScheduledButton estId={estId} id={m.id} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {d.promos.length > 0 && (
        <div className="table-defile" style={{ marginTop: 24 }}><table>
          <thead><tr><th>Envoyé le</th><th>Message</th><th>Groupe</th><th>Clients</th><th>Revenus sous 7 j</th></tr></thead>
          <tbody>{d.promos.map((p) => (
            <tr key={p.created_at}>
              <td className="small" style={{ whiteSpace: "nowrap" }}>{fmt(p.created_at)}</td><td>{p.body}</td>
              <td className="small">{groupLabel(p.audience)}</td><td>{p.recipients}</td>
              <td>{p.returned ?? 0}{p.window_done === false && <span className="small muted"> (en cours)</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      </>}
      {onglet === "automatiques" && <>
      <h2>Messages automatiques</h2>
      <p className="small muted" style={{ marginTop: 0 }}>
        Envoyés chaque jour vers 10 h, sauf « plus qu’un tampon » qui part juste après le tampon.
        Jamais plus d’un message automatique tous les 3 jours pour un même client (l’anniversaire passe toujours).
      </p>
      <AutoSettingsForm estId={estId} name={name} reward={reward} threshold={threshold} s={d.settings} birthdaysKnown={d.birthdays_known ?? 0} />

      </>}
      {onglet === "proximite" && <>
      <h2>Notification de proximité</h2>
      <p className="small muted" style={{ marginTop: 0 }}>
        Quand un client qui a votre carte dans son Wallet passe près de votre commerce, son téléphone peut afficher la carte sur l’écran verrouillé.
        C’est l’iPhone ou Android qui décide de l’afficher (localisation activée, distance), ce n’est jamais garanti. Cumul8 ne connaît pas la position de vos clients.
      </p>
      <LocationForm estId={estId} name={name} address={est.address ?? null} text={est.proximity_text ?? null} />

      </>}
      {onglet === "avis" && <>
      <h2>Avis Google</h2>
      <p className="small muted" style={{ marginTop: 0 }}>
        Un bouton « Laisser un avis Google » apparaît sur la carte de vos clients (après leur premier tampon) et au dos de leur carte Wallet.
        Google interdit de récompenser un avis : ce lien n’offre rien et s’affiche pour tout le monde.
      </p>
      <ReviewUrlForm estId={estId} url={est.google_review_url ?? null} />
      </>}
      </section>
    </>
  );
}
