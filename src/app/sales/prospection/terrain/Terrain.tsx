"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { telHref } from "@/lib/crm";
import {
  CLOSED, LEVEL_CLASS, activityOf, clusters, leadActivity, mapsSearch, needsVisit, rneRefused, routeOrder, scoreLead, statusLabel, streetOf, tourLinks, type Lead,
} from "@/lib/prospection";
import { setLeadStatus, type StatusInput } from "../actions";
import { frDate, inDays } from "../outils";

const GROUPS = [["proximite", "À moins de 500 m"], ["quartier", "Quartier"], ["rue", "Rue"], ["cp", "Code postal"], ["ville", "Ville"]] as const;
const OUTCOMES: [label: string, status: StatusInput["status"], note: string, days: number | null][] = [
  ["Intéressé", "interesse", "Intéressé", 2], ["Repasser", "a_relancer", "Repasser", 4], ["Gérant absent", "a_relancer", "Gérant absent", 3],
  ["Essai lancé", "essai_gratuit", "Essai lancé sur place", 7], ["Pas intéressé", "non_interesse", "Pas intéressé", null],
];

export function Terrain({ leads, now }: { leads: Lead[]; now: string }) {
  const date = useMemo(() => new Date(now), [now]);
  const [by, setBy] = useState<string>("proximite");
  const [scope, setScope] = useState("visite");
  const [picked, setPicked] = useState<string[]>([]);
  const list = useMemo(() => leads
    .filter((l) => l.address && !l.opposed_at && !l.excluded_reason && !CLOSED.includes(l.status) && (scope === "tous" || needsVisit(l)))
    .sort((a, b) => scoreLead(b, date).total - scoreLead(a, date).total), [leads, scope, date]);

  const groups = useMemo((): [string, Lead[]][] => {
    if (by === "proximite") {
      const g = clusters(list).map((x): [string, Lead[]] => [`Autour de ${streetOf(x[0].address)}`, x]);
      const without = list.filter((l) => l.latitude == null);
      return without.length ? [...g, ["Position inconnue", without]] : g;
    }
    const m = new Map<string, Lead[]>();
    for (const l of list) {
      const k = by === "quartier" ? l.district ?? "Quartier non renseigné" : by === "rue" ? streetOf(l.address) : by === "cp" ? l.postal_code ?? "Inconnu" : l.city ?? "Inconnue";
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "fr"));
  }, [list, by]);

  const tour = routeOrder(leads.filter((l) => picked.includes(l.id)));
  const links = tourLinks(tour);
  const toggle = (ids: string[], on: boolean) => setPicked((p) => (on ? [...new Set([...p, ...ids])] : p.filter((x) => !ids.includes(x))));

  return (
    <>
      <h1>Terrain</h1>
      <div className="card filtres">
        <div><label htmlFor="t-g">Regrouper par</label><select id="t-g" value={by} onChange={(e) => setBy(e.target.value)}>{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div><label htmlFor="t-s">Commerces</label><select id="t-s" value={scope} onChange={(e) => setScope(e.target.value)}><option value="visite">À visiter (aucun contact en ligne)</option><option value="tous">Tous les prospects ouverts</option></select></div>
      </div>
      <p className="small muted">{list.length} commerce{list.length > 1 ? "s" : ""}. Cochez ceux de votre tournée. Horaires à vérifier avant de passer.</p>
      <p className="small muted">« Refus au registre » : l’entreprise s’oppose à la prospection à partir de ses données du registre. Une visite reste votre décision, au cas par cas.</p>
      {tour.length > 0 && (
        <section className="card tournee" aria-label="Ma tournée">
          <div className="entete"><strong>Ma tournée : {tour.length} arrêt{tour.length > 1 ? "s" : ""}</strong><button className="lien-btn" onClick={() => setPicked([])}>Vider</button></div>
          <ol>{tour.map((l) => <li key={l.id}>{l.business_name} <span className="small muted">{l.address}</span></li>)}</ol>
          <div className="boutons">{links.map((u, i) => <a key={u} className="btn" href={u} target="_blank" rel="noopener noreferrer">{links.length > 1 ? `Itinéraire, partie ${i + 1}` : "Ouvrir l’itinéraire à pied"}</a>)}</div>
        </section>
      )}
      {groups.map(([name, items]) => {
        const all = items.every((l) => picked.includes(l.id));
        return (
          <section key={`${by}-${name}-${items[0].id}`} className="terrain-groupe">
            <div className="entete"><h2>{name} <span className="muted small">({items.length})</span></h2><button className="lien-btn" onClick={() => toggle(items.map((l) => l.id), !all)}>{all ? "Tout décocher" : "Tout cocher"}</button></div>
            {items.map((l) => <Stop key={l.id} l={l} date={date} on={picked.includes(l.id)} toggle={(v) => toggle([l.id], v)} />)}
          </section>
        );
      })}
    </>
  );
}

function Stop({ l, date, on, toggle }: { l: Lead; date: Date; on: boolean; toggle: (v: boolean) => void }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [again, setAgain] = useState<StatusInput | null>(null);
  const router = useRouter();
  const score = scoreLead(l, date);
  const save = (input: StatusInput) => start(async () => {
    const r = await setLeadStatus(input);
    setAgain(!r.ok && r.code === "recently_contacted" ? input : null);
    setMsg({ ok: r.ok, text: r.ok ? `Visite notée : ${statusLabel(input.status)}${input.followOn ? `, relance le ${frDate(input.followOn)}` : ""}.` : r.error });
    if (r.ok) { setNote(""); router.refresh(); }
  });
  return (
    <article className="card arret">
      <div className="arret-tete">
        <input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} aria-label={`Ajouter à la tournée : ${l.business_name}`} />
        <div><Link href={`/sales/prospection/${l.id}`}><strong>{l.business_name}</strong></Link> <span className={`pot ${LEVEL_CLASS[score.level]}`}>{score.total}</span>{rneRefused(l) && <small className="refus">Refus au registre</small>}
          <p className="small muted">{activityOf(leadActivity(l)).label} · {l.address}, {l.postal_code} {l.city} · {statusLabel(l.status)}</p>
          {l.notes && <p className="small">{l.notes}</p>}</div>
      </div>
      <div className="boutons"><a className="btn secondaire compact" href={mapsSearch(l)} target="_blank" rel="noopener noreferrer">Voir sur la carte</a>{l.phone && <a className="btn secondaire compact" href={telHref(l.phone)}>Appeler</a>}</div>
      <details><summary>Noter ma visite</summary>
        <label htmlFor={`v-${l.id}`}>Note (facultatif)</label>
        <textarea id={`v-${l.id}`} rows={2} maxLength={900} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. la gérante est là après 15 h" />
        <div className="actions-terrain">{OUTCOMES.map(([label, status, what, days]) => (
          <button key={label} className="btn secondaire" disabled={pending} onClick={() => save({ id: l.id, status, kind: "visite", note: note ? `${what}. ${note}` : what, followOn: days ? inDays(days) : "" })}>{label}</button>))}</div>
      </details>
      <div role="status" aria-live="polite">{msg && <p className={`alert ${msg.ok ? "ok" : "err"}`}>{msg.text} {again && <button className="lien-btn" onClick={() => save({ ...again, force: true })}>Noter quand même</button>}</p>}</div>
    </article>
  );
}
