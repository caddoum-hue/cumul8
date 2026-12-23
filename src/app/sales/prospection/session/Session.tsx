"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CLOSED, readyNow, scoreLead, TO_CONTACT, type Lead } from "@/lib/prospection";
import { LeadPanel } from "../LeadPanel";
import { saveLeadNote, scheduleFollowUp, setLeadStatus, type Result } from "../actions";
import { inDays, isDue, parisDay } from "../outils";

const QUEUES: Record<string, { label: string; help: string }> = {
  messages: { label: "À contacter par message", help: "Instagram, email ou Facebook trouvé." },
  relances: { label: "Relances du jour", help: "Relances arrivées à échéance." },
  verifier: { label: "Coordonnées à chercher ou vérifier", help: "Instagram introuvable ou à confirmer." },
  tout: { label: "Tous les prospects non contactés", help: "Du score le plus haut au plus bas, y compris sans contact en ligne." },
};

export function Session({ leads, isAdmin, now }: { leads: Lead[]; isAdmin: boolean; now: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const date = useMemo(() => new Date(now), [now]);
  const today = parisDay(date);
  // La file est figée au départ : l'ordre ne bouge pas pendant la session.
  const [queue, setQueue] = useState<string[] | null>(null);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<Record<string, number>>({});
  const [ask, setAsk] = useState<"" | "stop" | "tard" | "pertinent">("");
  const [later, setLater] = useState(inDays(7, date));
  const [err, setErr] = useState("");

  const [city, setCity] = useState("");
  const cities = useMemo(() => [...new Set(leads.map((l) => l.city).filter((c): c is string => Boolean(c)))].sort(), [leads]);

  const lists = useMemo(() => {
    const waiting = (l: Lead) => l.next_due !== null && l.next_due > today; // « plus tard » : pas avant la date choisie
    const base = leads.filter((l) => (!city || l.city === city) && !l.excluded_reason && !l.opposed_at && !CLOSED.includes(l.status));
    const sorted = (x: Lead[]) => [...x].sort((a, b) => scoreLead(b, date).total - scoreLead(a, date).total).map((l) => l.id);
    return {
      messages: sorted(base.filter((l) => readyNow(l) && !waiting(l))),
      relances: sorted(base.filter((l) => isDue(l, today))),
      verifier: sorted(base.filter((l) => TO_CONTACT.includes(l.status) && l.instagram_confidence !== "confirme")),
      tout: sorted(base.filter((l) => TO_CONTACT.includes(l.status) && !waiting(l))),
    } as Record<string, string[]>;
  }, [leads, city, date, today]);

  if (!queue) return (
    <>
      <h1>Ma session</h1>
      <p className="muted">Un commerce à la fois, le plus prometteur d’abord. Rien n’est envoyé à votre place.</p>
      {cities.length > 1 && <div className="session-ville"><label htmlFor="s-ville">Ville</label><select id="s-ville" value={city} onChange={(e) => setCity(e.target.value)}><option value="">Toutes</option>{cities.map((c) => <option key={c}>{c}</option>)}</select></div>}
      <div className="files">{Object.entries(QUEUES).map(([k, q]) => (
        <button key={k} className="card" disabled={lists[k].length === 0} onClick={() => { setQueue(lists[k]); setAt(0); setDone({}); }}>
          <strong>{q.label}</strong><span className="val">{lists[k].length}</span><span className="small muted">{q.help}</span>
        </button>))}</div>
    </>
  );

  const lead = leads.find((l) => l.id === queue[at]);
  const treated = Object.values(done).reduce((a, b) => a + b, 0);
  const next = (what: string) => { setDone((d) => ({ ...d, [what]: (d[what] ?? 0) + 1 })); setAt((i) => i + 1); setAsk(""); setErr(""); window.scrollTo({ top: 0 }); };
  const act = (what: string, fn: () => Promise<Result>) => start(async () => {
    const r = await fn();
    if (!r.ok) return setErr(r.error);
    next(what); router.refresh();
  });

  return (
    <>
      <div className="session-tete">
        <div className="entete"><strong data-testid="compteur">{Math.min(at + 1, queue.length)} sur {queue.length}</strong><span className="small muted">{treated} traité{treated > 1 ? "s" : ""} · {done["Contacté"] ?? 0} contacté{(done["Contacté"] ?? 0) > 1 ? "s" : ""}</span><button className="lien-btn" onClick={() => { setQueue(null); router.refresh(); }}>Terminer</button></div>
        <progress max={queue.length} value={at} aria-label="Avancement de la session" />
      </div>
      {at >= queue.length ? (
        <section className="card"><h1>Session terminée</h1><ul>{Object.entries(done).map(([k, n]) => <li key={k}>{k} : {n}</li>)}</ul>
          <div className="boutons"><button className="btn" onClick={() => { setQueue(null); router.refresh(); }}>Nouvelle session</button><Link className="btn secondaire" href="/sales/prospection">Retour au tableau</Link></div></section>
      ) : !lead ? <p className="card">Fiche indisponible. <button className="lien-btn" onClick={() => next("Passé")}>Suivant</button></p> : (
        <>
          <LeadPanel key={lead.id} lead={lead} isAdmin={isAdmin} now={now} heading="h1" onContacted={() => next("Contacté")} />
          <div className="session-actions" aria-label="Résultat">
            {err && <p className="alert err">{err}</p>}
            {ask === "stop" && <p className="opposition">Effacer ses coordonnées et ne plus jamais le contacter ? <button className="btn danger compact" disabled={pending} onClick={() => act("Ne plus contacter", () => setLeadStatus({ id: lead.id, status: "ne_plus_contacter" }))}>Confirmer</button></p>}
            {ask === "tard" && <div className="ligne"><label htmlFor="s-tard">Revenir le</label><input id="s-tard" type="date" min={today} value={later} onChange={(e) => setLater(e.target.value)} /><button className="btn compact" disabled={pending} onClick={() => act("Plus tard", () => scheduleFollowUp(lead.id, later))}>Valider</button></div>}
            {ask === "pertinent" && <form className="ligne" action={(f) => act("Non pertinent", () => saveLeadNote({ id: lead.id, type: "exclure", text: `Non pertinent : ${String(f.get("r")) || "sans précision"}` }))}><label htmlFor="s-r">Raison</label><input id="s-r" name="r" maxLength={150} placeholder="Ex. fermé, grande chaîne" /><button className="btn compact" disabled={pending}>Valider</button></form>}
            <div className="boutons">
              <button className="btn secondaire compact" disabled={pending} onClick={() => next("Passé")}>Passer</button>
              <button className="btn secondaire compact" disabled={pending} onClick={() => act("À vérifier", () => setLeadStatus({ id: lead.id, status: "a_rechercher" }))}>À vérifier</button>
              <button className="btn secondaire compact" disabled={pending} onClick={() => setAsk(ask === "tard" ? "" : "tard")}>À contacter plus tard</button>
              <button className="btn secondaire compact" disabled={pending} onClick={() => act("Déjà client", () => saveLeadNote({ id: lead.id, type: "exclure", text: "Déjà client Cumul8" }))}>Déjà client</button>
              <button className="btn secondaire compact" disabled={pending} onClick={() => setAsk(ask === "pertinent" ? "" : "pertinent")}>Non pertinent</button>
              <button className="btn secondaire compact rouge" disabled={pending} onClick={() => setAsk(ask === "stop" ? "" : "stop")}>Ne plus contacter</button>
              {at > 0 && <button className="lien-btn" onClick={() => { setAt((i) => i - 1); setAsk(""); }}>Précédent</button>}
            </div>
            <p className="small muted">Pour noter un contact, utilisez « J’ai envoyé ce message » dans la fiche : le commerce suivant s’affiche ensuite.</p>
          </div>
        </>
      )}
    </>
  );
}
