"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { parseEnriched, parseOldBase, type LeadRow, type Parsed } from "@/lib/prospection/import";
import { importLeads, type ImportReport } from "../actions";

const WHY: Record<string, string> = {
  siret: "même SIRET", name: "même nom et code postal", phone: "même téléphone", email: "même email", web: "même site", ig: "même Instagram",
  prospect_duplicate: "coordonnées déjà utilisées", invalid_input: "ligne refusée par la base",
};

/** Fiches enrichies (JSON) et ancienne base ReplyPro (CSV). Aperçu obligatoire avant d'écrire. */
export function ImportLeads() {
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<"" | "json" | "csv">("");
  const [source, setSource] = useState("");
  const [fallback, setFallback] = useState<"email_envoye" | "a_contacter">("email_envoye");
  const [parsed, setParsed] = useState<(Parsed & { ignored?: string[] }) | null>(null);
  const [report, setReport] = useState<{ data: ImportReport; done: boolean } | null>(null);
  const [err, setErr] = useState("");

  const send = (rows: LeadRow[], dry: boolean) => start(async () => {
    setErr("");
    const r = await importLeads(rows, dry);
    if (r.ok) setReport({ data: r.data, done: !dry }); else setErr(r.error);
  });
  const read = (text: string, k: "json" | "csv", fb: typeof fallback) => {
    const p = k === "json" ? parseEnriched(text) : parseOldBase(text, fb);
    setParsed(p); setReport(null); setErr("");
    if (p.rows.length) send(p.rows, true);
  };
  const pick = (k: "json" | "csv") => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_000_000) return setErr("Fichier trop lourd (3 Mo maximum).");
    const text = await file.text();
    setKind(k); setSource(text); read(text, k, fallback);
  };
  const by = (s: string) => report?.data.results.filter((r) => r.status === s) ?? [];
  const fresh = by("new").length;
  const changed = report?.data.results.filter((r) => r.completed || r.updated).length ?? 0;

  return (
    <>
      <h1>Importer des prospects</h1>
      <div className="lead-grille">
        <section className="card"><h2>Fiches préparées</h2>
          <p className="small muted">Le fichier « prospects-enrichis.json » préparé pour Cumul8, avec les coordonnées, les preuves et le niveau de confiance.</p>
          <label htmlFor="i-json">Fichier JSON</label><input id="i-json" type="file" accept=".json,application/json" onChange={pick("json")} /></section>
        <section className="card"><h2>Ancienne base ReplyPro</h2>
          <p className="small muted">Un CSV exporté de votre ancien outil. Il suffit d’une colonne de nom. Email, téléphone, Instagram, ville, statut et date sont reconnus s’ils existent.</p>
          <label htmlFor="i-fb">Lignes sans statut</label>
          <select id="i-fb" value={fallback} onChange={(e) => { const v = e.target.value as typeof fallback; setFallback(v); if (kind === "csv") read(source, "csv", v); }}><option value="email_envoye">Déjà contactées, ne pas solliciter à nouveau</option><option value="a_contacter">Jamais contactées</option></select>
          <label htmlFor="i-csv">Fichier CSV ReplyPro</label><input id="i-csv" type="file" accept=".csv,text/csv" onChange={pick("csv")} /></section>
      </div>
      <div role="status" aria-live="polite">
        {pending && <p>Vérification…</p>}
        {err && <p className="alert err">{err}</p>}
        {parsed && parsed.errors.length > 0 && <div className="alert err">{parsed.errors.length} ligne{parsed.errors.length > 1 ? "s" : ""} illisible{parsed.errors.length > 1 ? "s" : ""}<ul>{parsed.errors.slice(0, 20).map((e) => <li key={e.line}>Ligne {e.line} : {e.message}</li>)}</ul></div>}
        {parsed?.ignored && parsed.ignored.length > 0 && <p className="small muted">Colonnes non reprises : {parsed.ignored.join(", ")}.</p>}
        {report && <section className="card">
          <h2>{report.done ? "Import terminé" : "Aperçu, rien n’est encore enregistré"}</h2>
          <p><strong>{fresh}</strong> nouveau{fresh > 1 ? "x" : ""}, <strong>{by("known").length}</strong> déjà connu{by("known").length > 1 ? "s" : ""} (dont {changed} mis à jour), <strong>{by("opposed").length}</strong> opposé{by("opposed").length > 1 ? "s" : ""} laissé{by("opposed").length > 1 ? "s" : ""} de côté, <strong>{by("error").length}</strong> en erreur.</p>
          <p className="small muted">Une fiche déjà connue garde son statut, ses notes et son historique. Seuls ses champs vides sont complétés. Un contact ou un refus passé est repris si vous ne l’aviez pas encore sollicitée.</p>
          {report.done ? <Link className="btn" href="/sales/prospection">Voir le tableau</Link>
            : <button className="btn" disabled={pending || fresh + changed === 0} onClick={() => parsed && send(parsed.rows, false)}>{fresh ? `Importer ${fresh} commerce${fresh > 1 ? "s" : ""}` : `Mettre à jour ${changed} fiche${changed > 1 ? "s" : ""}`}</button>}
          {[...by("known"), ...by("opposed"), ...by("error")].length > 0 && <details><summary>Détail des lignes non créées</summary><ul className="small">{[...by("known"), ...by("opposed"), ...by("error")].map((r) => <li key={r.line}>{r.name} : {r.status === "opposed" ? "ne plus contacter" : r.status === "error" ? WHY[r.reason ?? ""] ?? "erreur" : `déjà connu, ${WHY[r.reason ?? ""] ?? r.reason}`}{r.owner === "other" && " (autre commercial)"}</li>)}</ul></details>}
        </section>}
      </div>
    </>
  );
}
