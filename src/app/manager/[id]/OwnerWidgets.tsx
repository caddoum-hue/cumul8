"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { activateEstablishment, revokeInvitation, revokeMember, reverseStamp } from "../actions";

const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

export function ActivateButton({ estId }: { estId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <>
      <button className="btn succes" disabled={pending} onClick={() => start(async () => {
        const r = await activateEstablishment(estId);
        if (r.ok) router.refresh(); else setError(r.error);
      })}>{pending ? "Activation…" : "Activer et démarrer l’essai de 30 jours"}</button>
      {error && <p className="alert err">{error}</p>}
    </>
  );
}

type Member = { user_id: string; role: string; revoked_at: string | null; name: string | null };
type Invitation = { id: string; email: string; expires_at: string; accepted_at: string | null; revoked_at: string | null };

export function TeamTable({ estId, me, members, invitations }: { estId: string; me: string; members: Member[]; invitations: Invitation[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    const r = await fn();
    if (r.ok) router.refresh(); else setError(r.error ?? null);
  });
  const pendingInv = invitations.filter((i) => !i.accepted_at && !i.revoked_at && new Date(i.expires_at) > new Date());
  return (
    <>
      <div className="table-defile"><table>
        <thead><tr><th>Membre</th><th>Rôle</th><th>Statut</th><th /></tr></thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.user_id}>
              <td>{m.name || "Sans nom"}{m.user_id === me && " (vous)"}</td>
              <td>{m.role === "owner" ? "Gérant" : "Employé"}</td>
              <td>{m.revoked_at ? "Révoqué" : "Actif"}</td>
              <td>{m.role === "staff" && !m.revoked_at && (
                <button className="btn danger" style={{ minHeight: 36, padding: "4px 10px" }} disabled={pending}
                  onClick={() => run(() => revokeMember(estId, m.user_id))}>Révoquer</button>)}</td>
            </tr>
          ))}
          {pendingInv.map((i) => (
            <tr key={i.id}>
              <td>{i.email}</td><td>Employé</td><td>Invitation en attente (jusqu’au {fmt(i.expires_at)})</td>
              <td><button className="btn secondaire" style={{ minHeight: 36, padding: "4px 10px" }} disabled={pending}
                onClick={() => run(() => revokeInvitation(estId, i.id))}>Annuler</button></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {error && <p className="alert err">{error}</p>}
    </>
  );
}

type Ev = { id: number; card_id: string; kind: string; created_at: string; reason: string | null; reversed: boolean; cooldown_override: boolean };
const LABEL: Record<string, string> = { stamp: "Tampon", stamp_reversal: "Annulation", reward_redeemed: "Cadeau utilisé" };

export function EventsTable({ estId, events }: { estId: string; events: Ev[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  if (events.length === 0) return <p className="muted">Aucun mouvement pour l’instant.</p>;
  const reverse = (ev: Ev) => {
    const reason = window.prompt("Motif de l’annulation (obligatoire) :");
    if (!reason) return;
    const key = crypto.randomUUID();
    start(async () => {
      const r = await reverseStamp(estId, ev.id, reason, key);
      setMsg(r.ok ? { ok: true, text: "Tampon annulé et journalisé." } : { ok: false, text: r.error });
      router.refresh();
    });
  };
  return (
    <>
      {msg && <p className={`alert ${msg.ok ? "ok" : "err"}`}>{msg.text}</p>}
      <div className="table-defile"><table>
        <thead><tr><th>Date</th><th>Carte</th><th>Mouvement</th><th /></tr></thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id}>
              <td>{fmt(e.created_at)}</td>
              <td className="small">{e.card_id.replace(/-/g, "").slice(0, 6).toUpperCase()}</td>
              <td>{LABEL[e.kind] ?? e.kind}{e.cooldown_override && " (dérogation)"}{e.reason && <span className="small muted"> · {e.reason}</span>}</td>
              <td>{e.kind === "stamp" && !e.reversed && (
                <button className="btn secondaire" style={{ minHeight: 36, padding: "4px 10px" }} disabled={pending} onClick={() => reverse(e)}>Annuler</button>)}
                {e.reversed && <span className="tag">Annulé</span>}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}
