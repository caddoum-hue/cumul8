"use client";
import { useMemo, useState } from "react";
import { DEFAULT_INPUT, simulate, type CalcInput } from "@/lib/calculator";

const FIELDS: { k: keyof CalcInput; label: string; help: string; step: string }[] = [
  { k: "N", label: "Achats habituels par mois (N)", help: "Achats qui seraient tamponnés même sans Cumul8.", step: "1" },
  { k: "X", label: "Achats supplémentaires supposés par mois (X)", help: "Hypothèse prudente : achats payants réellement en plus.", step: "1" },
  { k: "P", label: "Panier moyen en € HT (P)", help: "", step: "0.01" },
  { k: "M", label: "Marge par achat en € HT (M)", help: "Après coûts variables, avant fidélité.", step: "0.01" },
  { k: "S", label: "Tampons pour le cadeau (S)", help: "", step: "1" },
  { k: "C", label: "Coût du cadeau en € HT (C)", help: "Inclut le manque à gagner si le cadeau remplace une vente.", step: "0.01" },
  { k: "A", label: "Abonnement mensuel en € HT (A)", help: "19,90 € au mois, ou 16,58 € par mois en annuel.", step: "0.01" },
  { k: "B", label: "Coût évité de l’ancienne fidélité en € HT (B)", help: "Impression de cartes papier, etc. 0 si aucune.", step: "0.01" },
];
const eur = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export function Calculator() {
  const [raw, setRaw] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(DEFAULT_INPUT).map(([k, v]) => [k, String(v).replace(".", ",")])));
  const input = useMemo(() => Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, v.trim() === "" ? NaN : Number(v.replace(",", "."))])) as unknown as CalcInput, [raw]);
  const r = simulate(input);

  return (
    <div className="card" data-testid="calculator">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "0 16px" }}>
        {FIELDS.map((f) => (
          <div key={f.k}>
            <label htmlFor={`calc-${f.k}`}>{f.label}</label>
            <input id={`calc-${f.k}`} inputMode="decimal" value={raw[f.k]} onChange={(e) => setRaw({ ...raw, [f.k]: e.target.value })}
              aria-invalid={!r.ok && Boolean(r.errors[f.k])} aria-describedby={`calc-${f.k}-help`} />
            <div id={`calc-${f.k}-help`} className="small muted">{!r.ok && r.errors[f.k] ? <span style={{ color: "var(--err)" }}>{r.errors[f.k]}</span> : f.help}</div>
          </div>
        ))}
      </div>
      <div role="status" aria-live="polite" style={{ marginTop: 22, background: "var(--sable)", borderRadius: 16, padding: "8px 16px 14px" }}>
        {r.ok ? (
          <>
            <table>
              <tbody>
                <tr><td>Chiffre d’affaires supplémentaire simulé (X × P)</td><td style={{ textAlign: "right", whiteSpace: "nowrap" }} data-testid="calc-ca"><strong>{eur(r.extraRevenue)}</strong></td></tr>
                <tr><td>Coût moyen des cadeaux ((N + X) × C / S)</td><td style={{ textAlign: "right", whiteSpace: "nowrap" }} data-testid="calc-cadeaux"><strong>{eur(r.rewardsCost)}</strong></td></tr>
                <tr><td>{r.gain >= 0 ? "Gain estimé" : "Perte estimée"} (X × M − cadeaux − A + B)</td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }} data-testid="calc-gain"><strong style={{ color: r.gain >= 0 ? "var(--ok)" : "var(--err)", fontSize: "1.25rem", fontFamily: "var(--f-titre)" }}>{eur(r.gain)}</strong></td></tr>
                <tr><td>Achats supplémentaires pour couvrir les frais</td><td style={{ textAlign: "right" }} data-testid="calc-seuil"><strong>
                  {r.marginNotPositive ? "Aucun : chaque visite supplémentaire ne dégage pas de marge positive après récompense." : r.breakEvenExtraPurchases}
                </strong></td></tr>
              </tbody>
            </table>
            <p className="small muted" style={{ margin: "10px 0 0" }}>Simulation, aucune hausse garantie. Toutes les récompenses acquises sont supposées utilisées. Un tampon n’est pas une vente causée par Cumul8.</p>
          </>
        ) : <p className="alert err">Corrigez les champs signalés.</p>}
      </div>
    </div>
  );
}
