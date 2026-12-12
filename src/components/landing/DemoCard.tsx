"use client";
import { useState } from "react";

// Démonstration locale : aucun appel serveur, aucun effet en production.
const PRESETS = {
  cafe: { name: "Café Exemple", color: "#6B3E26", eligible: "café", threshold: 8, start: 6, reward: "un café offert" },
  snack: { name: "Snack Exemple", color: "#B45309", eligible: "formule", threshold: 8, start: 6, reward: "un dessert offert" },
  barber: { name: "Barbier Exemple", color: "#0B1B3F", eligible: "coupe", threshold: 6, start: 4, reward: "une coupe à moitié prix" },
} as const;
type Key = keyof typeof PRESETS;

export function DemoCard() {
  const [k, setK] = useState<Key>("cafe");
  const p = PRESETS[k];
  const [stamps, setStamps] = useState<number>(p.start);
  const [rewards, setRewards] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  const choose = (nk: Key) => { setK(nk); setStamps(PRESETS[nk].start); setRewards(0); setMsg(null); };
  const buy = () => {
    const n = stamps + 1;
    if (n >= p.threshold) { setStamps(n - p.threshold); setRewards((r) => r + 1); setMsg(`🎁 Cadeau débloqué : ${p.reward} !`); }
    else { setStamps(n); setMsg(`Tampon ajouté par l’équipe : ${n} / ${p.threshold}.`); }
  };
  const use = () => { setRewards((r) => r - 1); setMsg("Cadeau utilisé. La carte continue, rien n’est perdu."); };

  return (
    <div>
      <div className="row" role="group" aria-label="Choisir une démonstration" style={{ marginBottom: 10 }}>
        {(Object.keys(PRESETS) as Key[]).map((key) => (
          <button key={key} type="button" className={`btn ${key === k ? "" : "secondaire"}`} style={{ minHeight: 40, padding: "6px 14px" }}
            aria-pressed={key === k} onClick={() => choose(key)}>
            {key === "cafe" ? "Café" : key === "snack" ? "Snack" : "Barbier"}
          </button>
        ))}
      </div>
      <div className="card" style={{ borderTop: `8px solid ${p.color}`, maxWidth: 380, margin: 0 }} data-testid="demo-card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <strong style={{ color: p.color, fontSize: "1.2rem" }}>{p.name}</strong>
          <span className="tag">Démo</span>
        </div>
        <p style={{ margin: "6px 0 0" }}><strong data-testid="demo-progress">{stamps} / {p.threshold}</strong> tampons · un tampon par {p.eligible}</p>
        <div className="stamps" style={{ color: p.color }} aria-hidden="true">
          {Array.from({ length: p.threshold }, (_, i) => (
            <div key={i} className={`stamp ${i < stamps ? "on" : ""}`}><span>{i < stamps ? "✓" : i + 1}</span></div>
          ))}
        </div>
        {rewards > 0 && <p className="alert ok">🎁 {rewards} cadeau{rewards > 1 ? "x" : ""} disponible{rewards > 1 ? "s" : ""} : {p.reward}</p>}
        <div role="status" aria-live="polite" className="small" style={{ minHeight: 24 }}>{msg}</div>
        <div className="row" style={{ marginTop: 8 }}>
          <button type="button" className="btn succes" onClick={buy}>Simuler un achat</button>
          {rewards > 0 && <button type="button" className="btn secondaire" onClick={use}>Utiliser le cadeau</button>}
          <button type="button" className="btn secondaire" onClick={() => choose(k)}>Recommencer</button>
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>Simulation dans votre navigateur. En vrai, seul le personnel ajoute les tampons.</p>
      </div>
    </div>
  );
}
