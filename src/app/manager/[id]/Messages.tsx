import { supabaseServer } from "@/lib/supabase/server";
import { appleReady, googleReady } from "@/lib/wallet/config";
import { AutoSettingsForm, CancelScheduledButton, LocationForm, PromoForm, ReviewUrlForm, type Settings } from "./MessagesForms";
import { GROUPS } from "./groupes";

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

/** Messages du commerçant vers ses clients, envoyés sur les cartes Apple Wallet et Google Wallet. */
export async function Messages({ estId, name, reward, threshold, reviewUrl, address, proximityText }: {
  estId: string; name: string; reward: string; threshold: number; reviewUrl: string | null; address: string | null; proximityText: string | null;
}) {
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("owner_wallet_messages", { p_est: estId });
  if (error || !data) return null;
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
  return (
    <section className="card" id="messages">
      <h2>Messages à vos clients</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Vos clients qui ont ajouté la carte à leur <strong>Apple Wallet</strong> ou <strong>Google Wallet</strong> reçoivent
        vos messages en notification sur leur téléphone, et le message reste visible sur leur carte.
      </p>
      <div className="stat-ligne">
        <span>Clients joignables : <strong data-testid="msg-recipients">{d.recipients}</strong></span>
        <span>Messages automatiques (30 j) : <strong>{autoSent}</strong></span>
        {d.impact_auto && d.impact_auto.sent > 0 && (
          <span>Revenus après un message automatique : <strong data-testid="msg-impact">{d.impact_auto.returned} / {d.impact_auto.sent}</strong></span>
        )}
      </div>
      <p className="small muted" style={{ margin: "6px 0 0" }}>« Revenus » : clients qui ont eu au moins un tampon dans les 7 jours après le message.</p>

      <h3 style={{ marginTop: 20 }}>Envoyer un message maintenant</h3>
      <p className="small muted" style={{ marginTop: 0 }}>Une promo, une nouveauté, un horaire exceptionnel… Court et utile : un message qui lasse fait supprimer la carte.</p>
      <PromoForm estId={estId} name={name} groups={d.groups ?? { all: d.recipients }} disabled={!walletOn || d.recipients === 0 || blocked} hint={hint} />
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
        <div className="table-defile" style={{ marginTop: 16 }}><table>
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

      <h3 style={{ marginTop: 28 }}>Messages automatiques</h3>
      <p className="small muted" style={{ marginTop: 0 }}>
        Envoyés chaque jour vers 10 h, sauf « plus qu’un tampon » qui part juste après le tampon.
        Jamais plus d’un message automatique tous les 3 jours pour un même client (l’anniversaire passe toujours).
      </p>
      <AutoSettingsForm estId={estId} name={name} reward={reward} threshold={threshold} s={d.settings} birthdaysKnown={d.birthdays_known ?? 0} />

      <h3 style={{ marginTop: 28 }} id="proximite">Notification de proximité</h3>
      <p className="small muted" style={{ marginTop: 0 }}>
        Quand un client qui a votre carte dans son Wallet passe près de votre commerce, son téléphone peut afficher la carte sur l’écran verrouillé.
        C’est l’iPhone ou Android qui décide de l’afficher (localisation activée, distance), ce n’est jamais garanti. Cumul8 ne connaît pas la position de vos clients.
      </p>
      <LocationForm estId={estId} name={name} address={address} text={proximityText} />

      <h3 style={{ marginTop: 28 }} id="avis">Avis Google</h3>
      <p className="small muted" style={{ marginTop: 0 }}>
        Un bouton « Laisser un avis Google » apparaît sur la carte de vos clients (après leur premier tampon) et au dos de leur carte Wallet.
        Google interdit de récompenser un avis : ce lien n’offre rien et s’affiche pour tout le monde.
      </p>
      <ReviewUrlForm estId={estId} url={reviewUrl} />
    </section>
  );
}
