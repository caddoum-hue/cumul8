import { supabaseServer } from "@/lib/supabase/server";
import { appleReady, googleReady } from "@/lib/wallet/config";
import { AutoSettingsForm, PromoForm } from "./MessagesForms";

type Data = {
  settings: { gift_enabled: boolean; gift_days: number; gift_text: string; winback_enabled: boolean; winback_days: number; winback_text: string };
  recipients: number;
  quota: { last_24h: number; last_7d: number; next_at: string | null };
  sent_30d: { cadeau: number; relance: number };
  promos: { body: string; created_at: string; recipients: number }[];
};

const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Messages du commerçant vers ses clients, envoyés sur les cartes Apple Wallet et Google Wallet. */
export async function Messages({ estId, name, reward }: { estId: string; name: string; reward: string }) {
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("owner_wallet_messages", { p_est: estId });
  if (error || !data) return null;
  const d = data as Data;
  const walletOn = appleReady() || googleReady();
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
        <span>Rappels cadeau (30 j) : <strong>{d.sent_30d.cadeau}</strong></span>
        <span>Relances (30 j) : <strong>{d.sent_30d.relance}</strong></span>
      </div>

      <h3 style={{ marginTop: 20 }}>Envoyer un message maintenant</h3>
      <p className="small muted" style={{ marginTop: 0 }}>Une promo, une nouveauté, un horaire exceptionnel… Court et utile : un message qui lasse fait supprimer la carte.</p>
      <PromoForm estId={estId} name={name} disabled={!walletOn || d.recipients === 0 || blocked} hint={hint} />
      {d.promos.length > 0 && (
        <div className="table-defile" style={{ marginTop: 16 }}><table>
          <thead><tr><th>Envoyé le</th><th>Message</th><th>Clients</th></tr></thead>
          <tbody>{d.promos.map((p) => (
            <tr key={p.created_at}><td className="small" style={{ whiteSpace: "nowrap" }}>{fmt(p.created_at)}</td><td>{p.body}</td><td>{p.recipients}</td></tr>
          ))}</tbody>
        </table></div>
      )}

      <h3 style={{ marginTop: 28 }}>Messages automatiques</h3>
      <p className="small muted" style={{ marginTop: 0 }}>Envoyés chaque jour vers 10 h. Jamais plus d’un message automatique tous les 3 jours pour un même client.</p>
      <AutoSettingsForm estId={estId} name={name} reward={reward} s={d.settings} />
    </section>
  );
}
