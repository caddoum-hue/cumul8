"use client";
import { useMemo, useState } from "react";
import { simulate, type CalcInput } from "@/lib/calculator";
import { METIERS, METIER_PAR_DEFAUT, type Metier } from "@/lib/metiers";
import { PRICES } from "@/lib/pricing";

const eur = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const eurRond = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const txt = (v: number) => String(v).replace(".", ",");

type Champ = { k: keyof CalcInput; label: (m: Metier) => string; aide: (m: Metier) => string };

const PRINCIPAUX: Champ[] = [
  { k: "N", label: (m) => `${maj(m.unites)} de vos habitués par mois`, aide: () => "Ceux qui reviennent déjà. Ils auront droit au cadeau eux aussi, on le compte." },
  { k: "X", label: (m) => `${maj(m.unites)} en plus grâce à la carte, par mois`, aide: () => "Restez prudent : environ 1 habitué sur 10 qui revient une fois de plus." },
  { k: "P", label: () => "Ticket moyen (€ HT)", aide: () => "Ce que dépense un client à chaque passage." },
];
const AVANCES: Champ[] = [
  { k: "M", label: (m) => `Marge par ${m.unite} (€ HT)`, aide: () => "Ce qui vous reste une fois la marchandise payée." },
  { k: "S", label: (m) => `Tampons pour obtenir ${m.cadeau}`, aide: () => "Plus le seuil est bas, plus la carte motive… et plus elle coûte." },
  { k: "C", label: (m) => `Coût de ${m.cadeau} pour vous (€ HT)`, aide: () => "Le prix de revient, pas le prix de vente." },
  { k: "A", label: () => "Abonnement Cumul8 (€ HT par mois)", aide: () => "19,90 € au mois, ou 16,58 € par mois en annuel." },
  { k: "B", label: () => "Cartes papier que vous n’imprimez plus (€ HT par mois)", aide: () => "0 si vous n’en aviez pas." },
];

function valeursDe(m: Metier, garder?: Record<string, string>): Record<string, string> {
  return {
    N: txt(m.N), X: txt(m.X), P: txt(m.P), M: txt(m.M), S: txt(m.S), C: txt(m.C),
    A: garder?.A ?? txt(PRICES.monthlyCents / 100), B: garder?.B ?? "0",
  };
}

export function Calculator() {
  const [metier, setMetier] = useState<Metier>(METIER_PAR_DEFAUT);
  const [raw, setRaw] = useState<Record<string, string>>(() => valeursDe(METIER_PAR_DEFAUT));
  const input = useMemo(() => Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, v.trim() === "" ? NaN : Number(v.replace(",", "."))])) as unknown as CalcInput, [raw]);
  const r = simulate(input);

  const choisir = (m: Metier) => { setMetier(m); setRaw((avant) => valeursDe(m, avant)); };

  const champ = (f: Champ) => (
    <div key={f.k} className="simu-champ">
      <label htmlFor={`calc-${f.k}`}>{f.label(metier)}</label>
      <input id={`calc-${f.k}`} inputMode="decimal" value={raw[f.k]} onChange={(e) => setRaw({ ...raw, [f.k]: e.target.value })}
        aria-invalid={!r.ok && Boolean(r.errors[f.k])} aria-describedby={`calc-${f.k}-help`} />
      <div id={`calc-${f.k}-help`} className="small muted">{!r.ok && r.errors[f.k] ? <span style={{ color: "var(--err)" }}>{r.errors[f.k]}</span> : f.aide(metier)}</div>
    </div>
  );

  const avanceEnErreur = !r.ok && AVANCES.some((f) => r.errors[f.k]);
  const cadeauxParMois = r.ok ? Math.round((input.N + input.X) / input.S) : 0;
  const margeEnPlus = input.X * input.M;

  return (
    <div className="card simu" data-testid="calculator">
      <div className="simu-etape">1. Votre commerce</div>
      <div className="metiers" role="group" aria-label="Votre commerce">
        {METIERS.map((m) => (
          <button key={m.id} type="button" className="metier" aria-pressed={m.id === metier.id} onClick={() => choisir(m)}>
            <span aria-hidden="true">{m.emoji}</span> {m.nom}
          </button>
        ))}
      </div>
      <p className="simu-galere" data-testid="calc-galere">{metier.galere}</p>

      <div className="simu-grille">
        <div>
          <div className="simu-etape">2. Vos chiffres</div>
          {PRINCIPAUX.map(champ)}
          <details className="simu-avance" open={avanceEnErreur || undefined}>
            <summary>Affiner : marge, cadeau, abonnement</summary>
            {AVANCES.map(champ)}
          </details>
        </div>

        <div role="status" aria-live="polite" className="simu-resultat">
          {r.ok ? (
            <>
              <p className="simu-label">{r.gain >= 0 ? "Gain net estimé" : "Perte estimée"}, chaque mois</p>
              <p className={`simu-gros${r.gain < 0 ? " negatif" : ""}`}>
                {r.gain >= 0 ? "+" : ""}<span data-testid="calc-gain">{eur(r.gain)}</span>
              </p>
              <p className="simu-an">soit {eurRond(r.gain * 12)} sur un an, abonnement et cadeaux déduits</p>
              <ul className="simu-lignes">
                <li>
                  <span>{txt(input.X)} {input.X > 1 ? metier.unites : metier.unite} en plus<small>soit <span data-testid="calc-ca">{eur(r.extraRevenue)}</span> de chiffre d’affaires</small></span>
                  <b>+{eur(margeEnPlus)}</b>
                </li>
                <li>
                  <span>Cadeaux offerts<small>environ {cadeauxParMois} × {metier.cadeau}</small></span>
                  <b>−<span data-testid="calc-cadeaux">{eur(r.rewardsCost)}</span></b>
                </li>
                <li><span>Abonnement Cumul8</span><b>−{eur(input.A)}</b></li>
                {(input.B ?? 0) > 0 && <li><span>Cartes papier en moins</span><b>+{eur(input.B ?? 0)}</b></li>}
              </ul>
              <p className="simu-seuil">
                {r.marginNotPositive
                  ? <>Avec ces réglages, chaque {metier.unite} en plus coûte plus en cadeau qu’il ne rapporte : baissez le coût du cadeau ou montez le seuil.</>
                  : <>Rentable dès <b data-testid="calc-seuil">{r.breakEvenExtraPurchases}</b> {metier.unites} en plus par mois.</>}
              </p>
              <p className="simu-note">Simulation prudente, aucune hausse garantie. Tous les cadeaux gagnés sont supposés utilisés.</p>
            </>
          ) : <p className="alert err">Corrigez les champs signalés.</p>}
        </div>
      </div>
    </div>
  );
}
