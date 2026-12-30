"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { euros } from "@/lib/pricing";
import { assignDemoRequest, setBillingOffer, setEstablishmentStatus } from "./actions";

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "–");

type Est = { id: string; name: string; city: string | null; status: string; subscription_status: string; trial_ends_at: string | null; owner_email: string | null; cards: number; stamps: number; is_demo: boolean };
export function EstablishmentsTable({ rows, offres }: { rows: Est[]; offres: Record<string, number> }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const toggle = (e: Est) => {
    const next = e.status === "disabled" ? "active" : "disabled";
    const reason = window.prompt(next === "disabled" ? "Motif de la désactivation :" : "Motif de la réactivation :");
    if (!reason) return;
    start(async () => { const r = await setEstablishmentStatus(e.id, next, reason); setMsg(r.ok ? "Enregistré et journalisé." : r.error); router.refresh(); });
  };
  const tarif = (e: Est) => {
    const saisie = window.prompt(`Tarif réservé à ${e.name}, en euros PAR AN (119,88 = 9,99 € par mois). Laissez vide pour revenir au tarif public.`, offres[e.id] ? (offres[e.id] / 100).toFixed(2).replace(".", ",") : "119,88");
    if (saisie === null) return;
    const cents = saisie.trim() ? Math.round(Number(saisie.trim().replace(",", ".")) * 100) : null;
    start(async () => { const r = await setBillingOffer(e.id, cents); setMsg(r.ok ? (cents ? `${e.name} : ${euros(cents)} par an, visible de ce commerce seulement.` : `${e.name} : retour au tarif public.`) : r.error); router.refresh(); });
  };
  return (
    <>
      {msg && <p className="alert info">{msg}</p>}
      <table>
        <thead><tr><th>Commerce</th><th>Gérant</th><th>Statut</th><th>Fin d’essai</th><th>Cartes</th><th>Tampons</th><th /></tr></thead>
        <tbody>{rows.map((e) => (
          <tr key={e.id}>
            <td>{e.name} <span className="small muted">{e.city}</span>{e.is_demo && <span className="tag">démo</span>}{offres[e.id] && <span className="tag accent">{euros(offres[e.id])} / an</span>}</td>
            <td className="small">{e.owner_email}</td>
            <td>{e.status === "draft" ? "Non activé" : e.status === "disabled" ? "Désactivé" : e.subscription_status === "active" ? "Abonné" : "Essai"}</td>
            <td>{fmt(e.trial_ends_at)}</td><td>{e.cards}</td><td>{e.stamps}</td>
            <td className="row" style={{ flexWrap: "nowrap" }}><a className="btn secondaire" style={{ minHeight: 34, padding: "2px 10px" }} href={`/manager/${e.id}/carte`}>Modifier la carte</a>
              <button className="btn secondaire" style={{ minHeight: 34, padding: "2px 10px" }} disabled={pending} onClick={() => tarif(e)}>Tarif réservé</button>
              {e.status !== "draft" && <button className="btn secondaire" style={{ minHeight: 34, padding: "2px 10px" }} disabled={pending} onClick={() => toggle(e)}>
              {e.status === "disabled" ? "Réactiver" : "Désactiver"}</button>}</td>
          </tr>))}</tbody>
      </table>
    </>
  );
}

type Req = { id: string; business_name: string; contact_name: string; contact: string; sector: string | null; status: string; created_at: string; kind?: "demo" | "apercu"; city?: string | null; link?: string | null; logo_ok?: boolean };
type Sales = { user_id: string; email: string; revoked_at: string | null; prospects: number };
export function DemoRequests({ rows, sales }: { rows: Req[]; sales: Sales[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const active = sales.filter((s) => !s.revoked_at);
  if (rows.length === 0) return <p className="muted">Aucune demande.</p>;
  return (
    <>
      {msg && <p className="alert info">{msg}</p>}
      <table>
        <thead><tr><th>Date</th><th>Commerce</th><th>Contact</th><th>Statut</th><th>Attribuer à</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>
            <td>{fmt(r.created_at)}</td><td>{r.business_name} <span className="small muted">{r.sector}</span>
              {r.kind === "apercu" && <span className="tag accent">Aperçu{r.logo_ok ? " · logo OK" : " · sans logo"}</span>}
              {(r.city || r.link) && <div className="small muted">{[r.city, r.link].filter(Boolean).join(" · ")}</div>}</td>
            <td className="small">{r.contact_name} · {r.contact}</td><td>{r.status === "new" ? "Nouvelle" : "Attribuée"}</td>
            <td>{r.status === "new" && (active.length ? (
              <select aria-label={`Attribuer ${r.business_name}`} defaultValue="" disabled={pending} onChange={(e) => {
                const v = e.target.value; if (!v) return;
                start(async () => { const x = await assignDemoRequest(r.id, v); setMsg(x.ok ? "Demande envoyée dans le CRM (fiche créée, ou complétée si le commerce y était déjà)." : x.error); router.refresh(); });
              }}>
                <option value="">Choisir…</option>
                {active.map((s) => <option key={s.user_id} value={s.user_id}>{s.email}</option>)}
              </select>) : <span className="small muted">Aucun commercial</span>)}</td>
          </tr>))}</tbody>
      </table>
    </>
  );
}
