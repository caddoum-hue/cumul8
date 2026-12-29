"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConfirmer } from "@/components/espace/Confirmer";
import { Ico } from "@/components/espace/Ico";
import { activateEstablishment, revokeInvitation, revokeMember, reversePaperImport, reverseStamp } from "../actions";

const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

export function ActivateButton({ estId, secondaire }: { estId: string; secondaire?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <>
      <button className={`btn compact${secondaire ? " secondaire" : ""}`} disabled={pending} onClick={() => start(async () => {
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
  const [boite, confirmer] = useConfirmer();
  const pendingInv = invitations.filter((i) => !i.accepted_at && !i.revoked_at && new Date(i.expires_at) > new Date());
  const actifs = members.filter((m) => !m.revoked_at), anciens = members.filter((m) => m.revoked_at);
  const revoquer = async (m: Member) => {
    const ok = await confirmer({ titre: `Retirer l’accès de ${m.name || "cet employé"} ?`, texte: "Cette personne ne pourra plus scanner dès maintenant. Les tampons déjà donnés sont conservés.", oui: "Retirer l’accès", danger: true });
    if (ok !== null) run(() => revokeMember(estId, m.user_id));
  };
  return (
    <>
      {boite}
      <ul className="g-ops">
        {actifs.map((m) => (
          <li key={m.user_id}>
            <span className="g-avatar" aria-hidden="true">{(m.name || "?").charAt(0).toUpperCase()}</span>
            <span><b>{m.name || "Sans nom"}{m.user_id === me && " (vous)"}</b><small>{m.role === "owner" ? "Gérant, accès complet" : "Employé, scanner uniquement"}</small></span>
            {m.role === "staff" ? <button className="btn secondaire compact" disabled={pending} onClick={() => void revoquer(m)}>Révoquer</button> : <span className="tag ok">Gérant</span>}
          </li>
        ))}
        {pendingInv.map((i) => (
          <li key={i.id}>
            <span className="g-avatar attente" aria-hidden="true"><Ico n="email" size={18} /></span>
            <span><b>{i.email}</b><small>Invitation en attente (jusqu’au {fmt(i.expires_at)})</small></span>
            <button className="btn secondaire compact" disabled={pending} onClick={() => run(() => revokeInvitation(estId, i.id))}>Annuler</button>
          </li>
        ))}
        {anciens.map((m) => (
          <li key={m.user_id} className="ancien">
            <span className="g-avatar" aria-hidden="true">{(m.name || "?").charAt(0).toUpperCase()}</span>
            <span><b>{m.name || "Sans nom"}</b><small>Accès retiré</small></span><span className="tag">Révoqué</span>
          </li>
        ))}
      </ul>
      {error && <p className="alert err">{error}</p>}
    </>
  );
}

type Ev = { id: number; card_id: string; kind: string; delta: number; created_at: string; reason: string | null; reversed: boolean; cooldown_override: boolean };
const LABEL: Record<string, string> = { stamp: "Tampon", stamp_reversal: "Annulation", reward_redeemed: "Cadeau utilisé", paper_import: "Carte papier reprise", paper_import_reversal: "Reprise papier annulée" };

export function EventsTable({ estId, events }: { estId: string; events: Ev[] }) {
  const [pending, start] = useTransition();
  const [boite, confirmer] = useConfirmer();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [tout, setTout] = useState(false);
  const router = useRouter();
  if (events.length === 0) return <p className="muted">Aucun mouvement pour l’instant. Le premier apparaîtra dès votre premier scan.</p>;
  const reverse = async (ev: Ev) => {
    const papier = ev.kind === "paper_import";
    const reason = await confirmer({ titre: papier ? `Annuler la reprise de ${ev.delta} tampon${ev.delta > 1 ? "s" : ""} ?` : "Annuler ce tampon ?", texte: "La carte du client est corrigée tout de suite. L’opération reste visible dans l’historique, avec votre motif.", oui: papier ? "Annuler la reprise" : "Annuler le tampon", non: "Garder", danger: true,
      champ: { label: "Motif de l’annulation", exemple: papier ? "Ex. : 5 tampons au lieu de 6" : "Ex. : erreur de carte" } });
    if (!reason) return;
    const key = crypto.randomUUID();
    start(async () => {
      const r = await (papier ? reversePaperImport : reverseStamp)(estId, ev.id, reason, key);
      setMsg(r.ok ? { ok: true, text: papier ? "Reprise annulée. Vous pouvez la refaire au comptoir avec le bon nombre." : "Tampon annulé et journalisé." } : { ok: false, text: r.error });
      router.refresh();
    });
  };
  return (
    <>
      {boite}
      {msg && <p className={`alert ${msg.ok ? "ok" : "err"}`}>{msg.text}</p>}
      <div className="table-defile"><table>
        <thead><tr><th>Date</th><th>Carte</th><th>Mouvement</th><th /></tr></thead>
        <tbody>
          {(tout ? events : events.slice(0, 8)).map((e) => (
            <tr key={e.id}>
              <td>{fmt(e.created_at)}</td>
              <td className="small">{e.card_id.replace(/-/g, "").slice(0, 6).toUpperCase()}</td>
              <td>{LABEL[e.kind] ?? e.kind}{e.kind === "paper_import" && ` (${e.delta} tampon${e.delta > 1 ? "s" : ""})`}{e.cooldown_override && " (dérogation)"}{e.reason && <span className="small muted"> · {e.reason}</span>}</td>
              <td>{(e.kind === "stamp" || e.kind === "paper_import") && !e.reversed && (
                <button className="btn secondaire compact" disabled={pending} onClick={() => void reverse(e)}>Annuler</button>)}
                {e.reversed && <span className="tag">Annulé</span>}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {!tout && events.length > 8 && <button type="button" className="btn secondaire compact" style={{ marginTop: 12 }} onClick={() => setTout(true)}>Voir les {events.length - 8} précédents</button>}
    </>
  );
}
