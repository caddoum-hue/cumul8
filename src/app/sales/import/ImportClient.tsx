"use client";
import { useState, useTransition } from "react";
import { checkImport, type ImportCheck } from "@/lib/crm";
import { importProspects, type ImportResult } from "../actions";

const REASONS: Record<string, string> = {
  file: "doublon d'une ligne précédente du fichier", name: "même nom et même code postal (ou ville)", phone: "même téléphone",
  email: "même email", web: "même site internet", ig: "même compte Instagram", opposition: "commerce opposé à la prospection",
  stage: "statut non importable", invalid: "valeur refusée par la base",
};

export function ImportClient() {
  const [file, setFile] = useState<string | null>(null);
  const [check, setCheck] = useState<ImportCheck | null>(null);
  const [server, setServer] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const onFile = async (f: File | undefined) => {
    setCheck(null); setServer(null); setDone(null); setError(null);
    if (!f) return;
    if (f.size > 2_000_000) { setError("Fichier trop lourd (2 Mo maximum)."); return; }
    setFile(f.name);
    const c = checkImport(await f.text());
    setCheck(c);
    if (c.rows.length) start(async () => {
      const r = await importProspects(c.rows, true);
      if (r.ok) setServer(r.data); else setError(r.error);
    });
  };
  const run = () => check && start(async () => {
    const r = await importProspects(check.rows, false);
    if (r.ok) { setDone(r.data); setServer(null); } else setError(r.error);
  });

  const okCount = server?.results.filter((r) => r.status === "ok").length ?? 0;
  const issues = [
    ...(check?.errors.map((e) => ({ line: e.line, text: e.message })) ?? []),
    ...((done ?? server)?.results.filter((r) => r.status !== "ok").map((r) => ({
      line: r.line,
      text: `${r.status === "duplicate" ? "Doublon" : "Erreur"} : ${REASONS[r.reason ?? ""] ?? r.reason}${r.owner === "other" ? " (suivi par un autre commercial)" : r.owner === "me" ? " (déjà dans vos dossiers)" : ""}`,
    })) ?? []),
  ].sort((a, b) => a.line - b.line);

  return (
    <section className="card">
      <label htmlFor="csv">Fichier CSV</label>
      <input id="csv" type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} />
      {error && <p className="alert err" role="alert">{error}</p>}
      {check && (
        <div role="status" aria-live="polite">
          <p><strong>{file}</strong> : {check.total} ligne{check.total > 1 ? "s" : ""} lue{check.total > 1 ? "s" : ""}, {check.rows.length} valide{check.rows.length > 1 ? "s" : ""}, {check.errors.length} en erreur.</p>
          {check.unknownColumns.length > 0 && <p className="small muted">Colonnes ignorées : {check.unknownColumns.join(", ")}</p>}
          {pending && !done && <p className="muted">Vérification des doublons…</p>}
          {server && <p className="alert info">Prêt : <strong>{okCount}</strong> prospect{okCount > 1 ? "s" : ""} à importer. Rien n’a encore été enregistré.</p>}
          {done && <p className="alert ok">{done.inserted} prospect{done.inserted > 1 ? "s" : ""} importé{done.inserted > 1 ? "s" : ""}. <a href="/sales?statut=a_qualifier">Voir « À qualifier »</a></p>}
          {server && okCount > 0 && <button className="btn" onClick={run} disabled={pending}>{pending ? "Import…" : `Importer ${okCount} prospect${okCount > 1 ? "s" : ""}`}</button>}
          {issues.length > 0 && (
            <div className="table-scroll" style={{ marginTop: 14 }}>
              <table><thead><tr><th>Ligne</th><th>Non importée</th></tr></thead>
                <tbody>{issues.slice(0, 300).map((i, n) => <tr key={n}><td>{i.line}</td><td className="small">{i.text}</td></tr>)}</tbody></table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
