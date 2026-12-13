"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { simulate } from "@/lib/calculator";
import {
  METIERS, METIER_PAR_DEFAUT, SCENARIOS, UTILISATION_CADEAUX, habituesPourPayer, passages, rythme,
  type Metier, type ScenarioId,
} from "@/lib/metiers";
import { PRICES } from "@/lib/pricing";
import { Mascotte } from "@/components/Logo";

const eur = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const eurRond = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const txt = (v: number) => String(v).replace(".", ",");
const nb = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));
const pluriel = (n: number, un: string, plusieurs: string) => (n > 1 ? plusieurs : un);

type Cle = "clientsJour" | "habitues" | "P" | "jours" | "M" | "S" | "C" | "util" | "A" | "B";
type Champ = { k: Cle; label: (m: Metier) => string; aide: (m: Metier) => string; min?: number; max?: number; entier?: boolean };

const PRINCIPAUX: Champ[] = [
  { k: "clientsJour", label: () => "Clients par jour", aide: () => "Une journée normale, tous clients confondus.", min: 0, entier: true },
  { k: "P", label: () => "Ticket moyen (€)", aide: () => "Ce que dépense un client à chaque passage." },
  { k: "habitues", label: () => "Part d’habitués (%)", aide: () => "Les clients que vous reconnaissez. Une estimation suffit.", max: 100 },
];
const AVANCES: Champ[] = [
  { k: "jours", label: () => "Jours d’ouverture par mois", aide: () => "", min: 1, max: 31, entier: true },
  { k: "M", label: (m) => `Marge par ${m.unite} (€)`, aide: () => "Ce qui vous reste une fois la marchandise payée." },
  { k: "S", label: (m) => `Tampons pour obtenir ${m.cadeau}`, aide: () => "Calé sur le rythme de visite de votre métier.", min: 1, entier: true },
  { k: "C", label: (m) => `Coût de ${m.cadeau} pour vous (€)`, aide: () => "Le prix de revient, pas le prix de vente." },
  { k: "util", label: () => "Cadeaux réellement utilisés (%)", aide: () => "Toutes les cartes ne vont pas jusqu’au cadeau : une sur trois environ dans les études.", max: 100 },
  { k: "A", label: () => "Abonnement Cumul8 (€ HT par mois)", aide: () => "19,90 € au mois, ou 16,58 € par mois en annuel." },
  { k: "B", label: () => "Cartes papier que vous n’imprimez plus (€ par mois)", aide: () => "0 si vous n’en aviez pas." },
];

function valeursDe(m: Metier, garder?: Record<Cle, string>): Record<Cle, string> {
  return {
    clientsJour: txt(m.clientsJour), habitues: txt(m.habitues), P: txt(m.P), jours: txt(m.jours),
    M: txt(m.M), S: txt(m.S), C: txt(m.C),
    util: garder?.util ?? txt(UTILISATION_CADEAUX), A: garder?.A ?? txt(PRICES.monthlyCents / 100), B: garder?.B ?? "0",
  };
}

/** Un gland aux couleurs de la marque : l'écureuil en amasse un par tranche de 50 € gagnés. */
function Gland({ i }: { i: number }) {
  return (
    <svg viewBox="0 0 24 28" width="22" height="26" className="gland" style={{ animationDelay: `${i * 45}ms` }} aria-hidden="true">
      <path d="M4 11h16c0 8-4 14-8 15-4-1-8-7-8-15z" fill="#FF6542" />
      <path d="M2.5 10.5C3 6 7 4 12 4s9 2 9.5 6.5c.1.8-.5 1.5-1.3 1.5H3.8c-.8 0-1.4-.7-1.3-1.5z" fill="#B5471F" />
      <path d="M12 4V1.5" stroke="#B5471F" strokeWidth="2" strokeLinecap="round" />
      <path d="M7 15c.3 3 1.5 5.5 3 7" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Calculator() {
  const [metier, setMetier] = useState<Metier>(METIER_PAR_DEFAUT);
  const [scenario, setScenario] = useState<ScenarioId>("prudent");
  const [raw, setRaw] = useState<Record<Cle, string>>(() => valeursDe(METIER_PAR_DEFAUT));
  const boite = useRef<HTMLDivElement>(null);
  const resultat = useRef<HTMLDivElement>(null);
  const [barre, setBarre] = useState(false);

  // Barre de résultat collée en bas de l'écran (mobile) tant que le simulateur est visible mais pas son résultat.
  useEffect(() => {
    if (!boite.current || !resultat.current || typeof IntersectionObserver === "undefined") return;
    const vu = { boite: false, resultat: false };
    const obs = new IntersectionObserver((entries) => {
      for (const e of entries) vu[e.target === boite.current ? "boite" : "resultat"] = e.isIntersecting;
      setBarre(vu.boite && !vu.resultat);
    });
    obs.observe(boite.current);
    obs.observe(resultat.current);
    return () => obs.disconnect();
  }, []);

  const v = useMemo(() => Object.fromEntries(Object.entries(raw).map(([k, s]) => [k, nb(s)])) as Record<Cle, number>, [raw]);
  const erreurs: Partial<Record<Cle, string>> = {};
  for (const f of [...PRINCIPAUX, ...AVANCES]) {
    const x = v[f.k];
    if (!Number.isFinite(x) || x < (f.min ?? 0) || (f.entier && !Number.isInteger(x))) {
      erreurs[f.k] = f.entier ? `Nombre entier, ${f.min ?? 0} au minimum.` : "Nombre positif.";
    } else if (f.max !== undefined && x > f.max) erreurs[f.k] = `Maximum ${f.max}.`;
  }
  const hausse = SCENARIOS.find((s) => s.id === scenario)!.hausse;
  const valide = Object.keys(erreurs).length === 0;
  const { N, X } = valide ? passages({ clientsJour: v.clientsJour, habitues: v.habitues, jours: v.jours, hausse }) : { N: 0, X: 0 };
  const r = valide ? simulate({ N, X, P: v.P, M: v.M, S: v.S, C: (v.C * v.util) / 100, A: v.A, B: v.B }) : null;

  const choisir = (m: Metier) => { setMetier(m); setRaw((avant) => valeursDe(m, avant)); };

  const champ = (f: Champ) => (
    <div key={f.k} className="simu-champ">
      <label htmlFor={`calc-${f.k}`}>{f.label(metier)}</label>
      <input id={`calc-${f.k}`} inputMode="decimal" value={raw[f.k]} onChange={(e) => setRaw({ ...raw, [f.k]: e.target.value })}
        aria-invalid={Boolean(erreurs[f.k])} aria-describedby={`calc-${f.k}-help`} />
      <div id={`calc-${f.k}-help`} className="small muted">{erreurs[f.k] ? <span style={{ color: "var(--err)" }}>{erreurs[f.k]}</span> : f.aide(metier)}</div>
    </div>
  );

  const avanceEnErreur = AVANCES.some((f) => erreurs[f.k]);

  return (
    <div className="card simu" data-testid="calculator" ref={boite}>
      <div className="simu-etape">1. Votre commerce</div>
      <div className="metiers" role="group" aria-label="Votre commerce">
        {METIERS.map((m) => (
          <button key={m.id} type="button" className="metier" aria-pressed={m.id === metier.id} onClick={() => choisir(m)}>
            <span aria-hidden="true" className="metier-emoji">{m.emoji}</span> <span>{m.nom}</span>
          </button>
        ))}
      </div>
      <p className="simu-galere" data-testid="calc-galere">{metier.galere}</p>

      <div className="simu-grille">
        <div>
          <div className="simu-etape">2. Votre journée</div>
          <div className="simu-principaux">{PRINCIPAUX.map(champ)}</div>

          <div className="simu-etape" style={{ marginTop: 14 }}>3. Avec la carte, vos habitués reviennent…</div>
          <div className="scenarios" role="group" aria-label="Scénario">
            {SCENARIOS.map((s) => (
              <button key={s.id} type="button" className="scenario" aria-pressed={s.id === scenario} onClick={() => setScenario(s.id)}>
                <b>{s.nom}</b><span>+{s.hausse} % de passages</span>
              </button>
            ))}
          </div>
          {valide && (
            <p className="small muted" style={{ marginTop: 8 }}>
              Soit {X} {pluriel(X, metier.unite, metier.unites)} de plus par mois, sur les {N.toLocaleString("fr-FR")} de vos habitués.
            </p>
          )}

          <details className="simu-avance" open={avanceEnErreur || undefined}>
            <summary>Affiner : marge, cadeau, abonnement</summary>
            {AVANCES.map(champ)}
          </details>
        </div>

        <div role="status" aria-live="polite" className="simu-resultat" ref={resultat}>
          {r && r.ok ? (() => {
            const gain = r.gain;
            const seuil = !r.marginNotPositive && r.breakEvenExtraPurchases !== null ? rythme(r.breakEvenExtraPurchases, v.jours) : null;
            const cadeauxParMois = Math.round(((N + X) / v.S) * (v.util / 100));
            const valeurHabitue = metier.visitesAn * v.P;
            const aGarder = habituesPourPayer({ visitesAn: metier.visitesAn, M: v.M > 0 ? v.M : metier.M }, v.A);
            const glands = gain > 0 ? Math.min(12, Math.max(1, Math.round(gain / 50))) : 0;
            return (
              <>
                <div className="simu-tete">
                  <div>
                    <p className="simu-label">{gain >= 0 ? "Ce que vos habitués vous rapportent en plus" : "Perte estimée"}, chaque mois</p>
                    <p className={`simu-gros${gain < 0 ? " negatif" : ""}`}>
                      {gain >= 0 ? "+" : ""}<span data-testid="calc-gain">{eur(gain)}</span>
                    </p>
                    <p className="simu-an">soit {eurRond(gain * 12)} sur un an, cadeaux et abonnement déduits</p>
                  </div>
                  <Mascotte pose={gain > 0 ? "fete" : "dodo"} size={92} className="simu-ecureuil" />
                </div>
                <div className="simu-reserve" data-testid="calc-glands" data-glands={glands} key={`${metier.id}-${scenario}-${glands}`}>
                  {Array.from({ length: glands }, (_, i) => <Gland key={i} i={i} />)}
                  {glands > 0 && <span className="small">un gland = 50 € mis de côté chaque mois</span>}
                </div>

                {seuil && (
                  <p className="simu-seuil">
                    Cumul8 est payé dès <b><span data-testid="calc-seuil">{seuil.n}</span> {pluriel(seuil.n, metier.unite, metier.unites)} de plus par {seuil.par}</b>.
                  </p>
                )}
                {r.marginNotPositive && (
                  <p className="simu-seuil">Avec ces réglages, chaque {metier.unite} en plus coûte plus en cadeau qu’il ne rapporte : baissez le coût du cadeau ou montez le nombre de tampons.</p>
                )}

                <ul className="simu-lignes">
                  <li>
                    <span>{X} {pluriel(X, metier.unite, metier.unites)} de plus<small>soit <span data-testid="calc-ca">{eur(r.extraRevenue)}</span> de chiffre d’affaires</small></span>
                    <b>+{eur(X * v.M)}</b>
                  </li>
                  <li>
                    <span>Cadeaux offerts<small>environ {cadeauxParMois} × {metier.cadeau}</small></span>
                    <b>−<span data-testid="calc-cadeaux">{eur(r.rewardsCost)}</span></b>
                  </li>
                  <li><span>Abonnement Cumul8</span><b>−{eur(v.A)}</b></li>
                  {v.B > 0 && <li><span>Cartes papier en moins</span><b>+{eur(v.B)}</b></li>}
                </ul>

                <div className="simu-habitue" data-testid="calc-habitue">
                  <b>Un habitué qui part, c’est {eurRond(valeurHabitue)} de chiffre d’affaires perdu par an</b>{" "}
                  ({metier.visitesAn} {pluriel(metier.visitesAn, metier.unite, metier.unites)} × {eur(v.P)}).
                  {" "}{aGarder === 1 ? "En garder un seul" : `En garder ${aGarder}`} suffit à payer Cumul8 pour l’année.
                </div>

                <Link href="/inscription" className="btn accent large simu-cta">Lancer ma carte de fidélité <span className="fleche">→</span></Link>
                <p className="simu-note">{PRICES.trialDays} jours gratuits, sans carte bancaire. Simulation, aucune hausse garantie.</p>
              </>
            );
          })() : <p className="alert err">Corrigez les champs signalés.</p>}
        </div>
      </div>

      {r && r.ok && (
        <div className={`simu-barre${barre ? " visible" : ""}`} aria-hidden={!barre}>
          <span>{metier.emoji} {r.gain >= 0 ? "+" : ""}{eurRond(r.gain)} <small>par mois</small></span>
          <button type="button" tabIndex={barre ? 0 : -1} onClick={() => resultat.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>Voir le détail</button>
        </div>
      )}
    </div>
  );
}
