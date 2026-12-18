"use client";
import { useState } from "react";
import { Pass } from "@/components/Pass";

// Démonstration locale : aucun appel serveur, aucun effet en production.
const PRESETS = {
  cafe: { name: "Café Exemple", sector: "cafe", color: "#5B3A29", eligible: "café", threshold: 8, start: 6, reward: "Un café offert" },
  snack: { name: "Snack Exemple", sector: "snack", color: "#C2410C", eligible: "formule", threshold: 8, start: 6, reward: "Un dessert offert" },
  barber: { name: "Barbier Exemple", sector: "barber", color: "#24364F", eligible: "coupe", threshold: 6, start: 4, reward: "Coupe à moitié prix" },
} as const;
type Key = keyof typeof PRESETS;

export function DemoCard({ initial = "cafe" }: { initial?: Key }) {
  const [k, setK] = useState<Key>(initial);
  const p = PRESETS[k];
  const [stamps, setStamps] = useState<number>(PRESETS[initial].start);
  const [rewards, setRewards] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  const choose = (nk: Key) => { setK(nk); setStamps(PRESETS[nk].start); setRewards(0); setMsg(null); };
  const buy = () => {
    const n = stamps + 1;
    if (n >= p.threshold) { setStamps(n - p.threshold); setRewards((r) => r + 1); setMsg(`🎁 Cadeau débloqué : ${p.reward.toLowerCase()} !`); }
    else { setStamps(n); setMsg(`+1 tampon ajouté par l’équipe : ${n} / ${p.threshold}.`); }
  };
  const use = () => { setRewards((r) => r - 1); setMsg("Cadeau utilisé. La carte continue, rien n’est perdu."); };

  return (
    <div data-testid="demo-card">
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
        <div className="segment" role="group" aria-label="Choisir une démonstration">
          {(Object.keys(PRESETS) as Key[]).map((key) => (
            <button key={key} type="button" aria-pressed={key === k} onClick={() => choose(key)}>
              {key === "cafe" ? "Café" : key === "snack" ? "Snack" : "Barbier"}
            </button>
          ))}
        </div>
      </div>
      <div className="telephone">
        <div className="ecran">
          <Pass name={p.name} sector={p.sector} color={p.color} count={stamps} threshold={p.threshold} reward={p.reward}
            cardRef="DÉMO" progressTestId="demo-progress" key={k} />
          <div style={{ minHeight: 64, marginTop: 12 }}>
            {rewards > 0 && <p className="alert ok" style={{ margin: "0 0 8px" }}>🎁 {rewards} cadeau{rewards > 1 ? "x" : ""} disponible{rewards > 1 ? "s" : ""}</p>}
            <div role="status" aria-live="polite" className="small" style={{ fontWeight: 550, textAlign: "center" }}>
              {msg ?? `Un tampon par ${p.eligible}. Touchez « Simuler un achat ».`}
            </div>
          </div>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            <button type="button" className="btn accent" onClick={buy}>Simuler un achat</button>
            <div style={{ display: "grid", gridTemplateColumns: rewards > 0 ? "1fr 1fr" : "1fr", gap: 8 }}>
              {rewards > 0 && <button type="button" className="btn secondaire" onClick={use}>Utiliser le cadeau</button>}
              <button type="button" className="btn secondaire" onClick={() => choose(k)}>Recommencer</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
