"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormAction } from "@/components/FormAction";
import { INTERACTIONS, MEASURED_STAGES, STAGES, TASK_KINDS } from "@/lib/crm";
import { addTask, logInteraction, setTaskDone } from "./actions";

export type Task = { id: string; kind: string; title: string; due_on: string; done_at: string | null; prospect_id: string; prospects?: { business_name: string } | null };
const todayIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); };

/** Journal rapide : type d'échange, résumé, nouveau statut, relance facultative. */
export function InteractionForm({ prospect, stage, opposed, compact }: { prospect: string; stage: string; opposed: boolean; compact?: boolean }) {
  const k = (x: string) => `${prospect}-${x}`;
  return (
    <FormAction action={logInteraction} submit="Noter" className="">
      <input type="hidden" name="prospect" value={prospect} />
      <label htmlFor={k("kind")}>Type</label>
      <select id={k("kind")} name="kind" defaultValue={opposed ? "reponse" : "visite"}>
        {INTERACTIONS.filter(([v]) => !opposed || v === "reponse").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <label htmlFor={k("sum")}>Résumé</label>
      <textarea id={k("sum")} name="summary" rows={compact ? 1 : 2} maxLength={1000} placeholder="Ce qui a été dit, l'objection, le bon moment pour revenir…" />
      {!opposed && <>
        <label htmlFor={k("st")}>Nouveau statut</label>
        <select id={k("st")} name="stage" defaultValue="">
          <option value="">Inchangé ({STAGES.find(([s]) => s === stage)?.[1]})</option>
          {STAGES.filter(([s]) => s !== stage && !MEASURED_STAGES.slice(1).includes(s) && s !== "ne_plus_contacter").map(([s, l]) => <option key={s} value={s}>{l}</option>)}
        </select>
        <label htmlFor={k("var")}>Variante de message (facultatif)</label>
        <input id={k("var")} name="variant" maxLength={60} placeholder="Ex. CAF-12" />
        <label htmlFor={k("rel")}>Relance le (facultatif)</label>
        <input id={k("rel")} name="relance_on" type="date" min={todayIso()} />
        <input type="hidden" name="relance_title" value="Relancer" />
      </>}
    </FormAction>
  );
}

export function TaskForm({ prospect }: { prospect: string }) {
  return (
    <FormAction action={addTask} submit="Programmer" className="">
      <input type="hidden" name="prospect" value={prospect} />
      <div className="grille" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
        <div><label htmlFor={`${prospect}-tk`}>Type</label>
          <select id={`${prospect}-tk`} name="kind" defaultValue="relance">{TASK_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor={`${prospect}-td`}>Pour le</label><input id={`${prospect}-td`} name="due_on" type="date" required defaultValue={inDays(3)} /></div>
      </div>
      <label htmlFor={`${prospect}-tt`}>Action</label>
      <input id={`${prospect}-tt`} name="title" required maxLength={200} placeholder="Ex. repasser avec l'aperçu de la carte" />
    </FormAction>
  );
}

export function TaskList({ tasks, showProspect }: { tasks: Task[]; showProspect?: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  if (tasks.length === 0) return <p className="muted small">Aucune relance.</p>;
  const today = todayIso();
  return (
    <>
      {err && <p className="alert err">{err}</p>}
      <ul style={{ listStyle: "none", padding: 0, margin: "0 0 10px" }}>
        {tasks.map((t) => (
          <li key={t.id} className="row" style={{ borderBottom: "1px solid var(--bord)", padding: "8px 0", flexWrap: "nowrap", alignItems: "flex-start" }}>
            <input type="checkbox" aria-label={`Fait : ${t.title}`} checked={Boolean(t.done_at)} disabled={pending} style={{ width: 22, height: 22, flex: "none", marginTop: 2 }}
              onChange={(e) => { const done = e.target.checked; start(async () => { const r = await setTaskDone(t.id, done); setErr(r.ok ? null : r.error ?? null); router.refresh(); }); }} />
            <span style={{ textDecoration: t.done_at ? "line-through" : undefined }}>
              {showProspect && t.prospects && <><a href={`/sales/prospect/${t.prospect_id}`}><strong>{t.prospects.business_name}</strong></a> · </>}
              {t.title} <span className={`small ${!t.done_at && t.due_on < today ? "retard" : "muted"}`}>
                {TASK_KINDS.find(([k]) => k === t.kind)?.[1]} · {new Date(t.due_on).toLocaleDateString("fr-FR")}</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
