"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormAction } from "@/components/FormAction";
import { CHANNELS, channelLabel } from "@/lib/crm";
import { saveCommissionRule, setCommissionRuleState } from "../actions";

export type Rule = { id: string; label: string; channel: string | null; kind: "fixe" | "pourcentage"; amount_cents: number | null; percent: number | null; base_cents: number | null; months: number; contract_ref: string | null; valid_from: string; valid_to: string | null; validated_at: string | null; archived_at: string | null };
const eur = (c: number | null) => (c == null ? "–" : (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }));

export function CommissionRules({ rules, isAdmin }: { rules: Rule[]; isAdmin: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const act = (id: string, state: "validate" | "archive") => {
    if (!window.confirm(state === "validate" ? "Valider cette règle ? Elle s'appliquera aux abonnements payants et ne pourra plus être modifiée." : "Archiver cette règle ?")) return;
    start(async () => { const r = await setCommissionRuleState(id, state); setMsg(r.ok ? "Enregistré et journalisé." : r.error ?? null); router.refresh(); });
  };
  return (
    <>
      <h3>Règles {isAdmin ? "" : "en vigueur"}</h3>
      {msg && <p className="alert info">{msg}</p>}
      {rules.length === 0 ? <p className="muted small">Aucune règle {isAdmin ? "enregistrée" : "validée"}. Le barème sera saisi après signature du contrat commercial.</p> : (
        <div className="table-scroll"><table>
          <thead><tr><th>Règle</th><th>Canal</th><th>Calcul</th><th>Période</th><th>État</th>{isAdmin && <th />}</tr></thead>
          <tbody>{rules.map((r) => (
            <tr key={r.id}>
              <td>{r.label}{r.contract_ref && <span className="small muted"> · {r.contract_ref}</span>}</td>
              <td className="small">{r.channel ? channelLabel(r.channel) : "Tous"}</td>
              <td className="small">{r.kind === "fixe" ? `${eur(r.amount_cents)} par abonnement payant` : `${r.percent} % de ${eur(r.base_cents)} × ${r.months} mois`}</td>
              <td className="small">{new Date(r.valid_from).toLocaleDateString("fr-FR")} → {r.valid_to ? new Date(r.valid_to).toLocaleDateString("fr-FR") : "sans fin"}</td>
              <td className="small">{r.archived_at ? "Archivée" : r.validated_at ? "Validée" : "Brouillon"}</td>
              {isAdmin && <td className="row" style={{ flexWrap: "nowrap" }}>
                {!r.validated_at && !r.archived_at && <button className="btn secondaire compact-btn" disabled={pending} onClick={() => act(r.id, "validate")}>Valider</button>}
                {!r.archived_at && <button className="btn secondaire compact-btn" disabled={pending} onClick={() => act(r.id, "archive")}>Archiver</button>}
              </td>}
            </tr>))}</tbody>
        </table></div>
      )}
      {isAdmin && (
        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: "pointer", fontWeight: 550 }}>Ajouter une règle (brouillon)</summary>
          <p className="small muted">Saisissez uniquement les règles prévues au contrat signé. Une règle ne s’applique qu’une fois validée, et ne se modifie plus ensuite.</p>
          <FormAction action={saveCommissionRule} submit="Enregistrer en brouillon" className="">
            <div className="grille">
              <div><label htmlFor="cr-l">Libellé</label><input id="cr-l" name="label" required minLength={2} maxLength={120} /></div>
              <div><label htmlFor="cr-c">Canal</label><select id="cr-c" name="channel" defaultValue=""><option value="">Tous les canaux</option>{CHANNELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div><label htmlFor="cr-k">Type</label><select id="cr-k" name="kind" defaultValue="fixe"><option value="fixe">Montant fixe</option><option value="pourcentage">Pourcentage</option></select></div>
              <div><label htmlFor="cr-a">Montant fixe (€ HT)</label><input id="cr-a" name="amount_eur" inputMode="decimal" /></div>
              <div><label htmlFor="cr-p">Pourcentage</label><input id="cr-p" name="percent" inputMode="decimal" /></div>
              <div><label htmlFor="cr-b">Base mensuelle (€ HT)</label><input id="cr-b" name="base_eur" inputMode="decimal" /></div>
              <div><label htmlFor="cr-m">Nombre de mois</label><input id="cr-m" name="months" inputMode="numeric" defaultValue="1" /></div>
              <div><label htmlFor="cr-r">Référence du contrat</label><input id="cr-r" name="contract_ref" maxLength={200} /></div>
              <div><label htmlFor="cr-f">Valable du</label><input id="cr-f" name="valid_from" type="date" /></div>
              <div><label htmlFor="cr-t">au (facultatif)</label><input id="cr-t" name="valid_to" type="date" /></div>
            </div>
          </FormAction>
        </details>
      )}
    </>
  );
}
