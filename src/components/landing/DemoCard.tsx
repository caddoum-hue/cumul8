"use client";
import { useState } from "react";
import { brandVars } from "@/lib/couleur";

// Démonstration locale : aucun appel serveur, aucun effet en production.
const PRESETS = {
  cafe: { name: "Café Exemple", color: "#5B3A29", eligible: "café", threshold: 8, start: 6, reward: "un café offert" },
  snack: { name: "Snack Exemple", color: "#C2410C", eligible: "formule", threshold: 8, start: 6, reward: "un dessert offert" },
  barber: { name: "Barbier Exemple", color: "#1F3A5F", eligible: "coupe", threshold: 6, start: 4, reward: "une coupe à moitié prix" },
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
    <div className="demo-cadre">
      <div className="segment" role="group" aria-label="Choisir une démonstration">
        {(Object.keys(PRESETS) as Key[]).map((key) => (
          <button key={key} type="button" aria-pressed={key === k} onClick={() => choose(key)}>
            {key === "cafe" ? "Café" : key === "snack" ? "Snack" : "Barbier"}
          </button>
        ))}
      </div>
      <div className="pass" style={{ ...brandVars(p.color), maxWidth: 400 }} data-testid="demo-card">
        <div className="pass-tete">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <p className="sur">Carte de fidélité</p>
              <p className="nom">{p.name}</p>
            </div>
            <span className="ref">DÉMO</span>
          </div>
          <div className="compte"><strong data-testid="demo-progress">{stamps} / {p.threshold}</strong><span>tampons</span></div>
          <div className="barre" aria-hidden="true"><i style={{ width: `${(stamps / p.threshold) * 100}%` }} /></div>
        </div>
        <div className="pass-corps">
          <div className="stamps" style={{ color: p.color, gridTemplateColumns: `repeat(${Math.min(p.threshold, 4)}, 1fr)` }} aria-hidden="true">
            {Array.from({ length: p.threshold }, (_, i) => (
              <div key={`${k}-${i}-${i < stamps}`} className={`stamp ${i < stamps ? "on" : ""}`}><span>{i < stamps ? "✓" : i + 1}</span></div>
            ))}
          </div>
          <p className="small muted" style={{ margin: 0 }}>Un tampon par {p.eligible}. Après {p.threshold} : <strong style={{ color: "var(--encre)" }}>{p.reward}</strong>.</p>
          {rewards > 0 && <p className="alert ok">🎁 {rewards} cadeau{rewards > 1 ? "x" : ""} disponible{rewards > 1 ? "s" : ""} : {p.reward}</p>}
          <div role="status" aria-live="polite" className="small" style={{ minHeight: 24, marginTop: 8, fontWeight: 600 }}>{msg}</div>
          <div className="row" style={{ marginTop: 6 }}>
            <button type="button" className="btn accent" onClick={buy}>Simuler un achat</button>
            {rewards > 0 && <button type="button" className="btn secondaire" onClick={use}>Utiliser le cadeau</button>}
            <button type="button" className="btn secondaire" onClick={() => choose(k)}>Recommencer</button>
          </div>
        </div>
      </div>
      <p className="small muted" style={{ marginTop: 12, maxWidth: 400 }}>Simulation dans votre navigateur. En vrai, seul le personnel ajoute les tampons.</p>
    </div>
  );
}
