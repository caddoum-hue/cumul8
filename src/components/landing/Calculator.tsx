"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { simulate } from "@/lib/calculator";
import {
  HAUSSE_PRUDENTE, METIERS, METIER_PAR_DEFAUT, UTILISATION_CADEAUX, habituesPourPayer, passages, rythme,
  type Metier,
} from "@/lib/metiers";
import { PRICES } from "@/lib/pricing";
import { Mascotte } from "@/components/Logo";

const eur = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const eurRond = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const txt = (v: number) => String(v).replace(".", ",");
const nb = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));
const pluriel = (n: number, un: string, plusieurs: string) => (n > 1 ? plusieurs : un);

type Cle = "clientsJour" | "habitues" | "hausse" | "P" | "jours" | "M" | "S" | "C" | "util" | "A" | "B";
type Champ = { k: Cle; label: (m: Metier) => string; aide: (m: Metier) => string; min?: number; max?: number; entier?: boolean };

const PRINCIPAUX: Champ[] = [
  { k: "clientsJour", label: () => "Clients par jour", aide: () => "Une journée normale, tous clients confondus.", min: 0, entier: true },
  { k: "P", label: () => "Ticket moyen (€)", aide: () => "Ce que dépense un client à chaque passage." },
];
const AVANCES: Champ[] = [
  { k: "habitues", label: () => "Part d’habitués (%)", aide: () => "Valeur courante pour votre métier. Ajustez si vous la connaissez.", max: 100 },
  { k: "hausse", label: () => "Passages en plus des habitués (%)", aide: () => "Notre hypothèse prudente. Les cadeaux sont comptés sur tous les passages, même ceux qui auraient eu lieu sans carte.", max: 100 },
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
    clientsJour: txt(m.clientsJour), habitues: txt(m.habitues), hausse: garder?.hausse ?? txt(HAUSSE_PRUDENTE), P: txt(m.P), jours: txt(m.jours),
    M: txt(m.M), S: txt(m.S), C: txt(m.C),
    util: garder?.util ?? txt(UTILISATION_CADEAUX), A: garder?.A ?? txt(PRICES.monthlyCents / 100), B: garder?.B ?? "0",
  };
}

export function Calculator() {
  const [metier, setMetier] = useState<Metier>(METIER_PAR_DEFAUT);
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
  const valide = Object.keys(erreurs).length === 0;
  const { N, X } = valide ? passages({ clientsJour: v.clientsJour, habitues: v.habitues, jours: v.jours, hausse: v.hausse }) : { N: 0, X: 0 };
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
          <div className="simu-etape">2. Votre commerce en chiffres</div>
          <div className="simu-principaux">{PRINCIPAUX.map(champ)}</div>

          <div className="simu-projection" data-testid="calc-projection">
            <b>Notre projection, volontairement prudente</b>
            <p>
              Sur vos {Number.isFinite(v.clientsJour) ? v.clientsJour : metier.clientsJour} clients par jour, environ {Number.isFinite(v.habitues) ? v.habitues : metier.habitues} % sont des habitués.
              {valide && <> Avec une carte qui avance à chaque passage, on compte qu’ils reviennent <b>1 fois de plus toutes les {Math.round(100 / Math.max(1, v.hausse))} visites</b> : {X} {pluriel(X, metier.unite, metier.unites)} de plus par mois.</>}
            </p>
            <p className="small">On compte aussi les cadeaux de ceux qui seraient venus de toute façon, et la moitié des cadeaux réellement utilisés. Si la carte fait mieux, tant mieux.</p>
          </div>

          <details className="simu-avance" open={avanceEnErreur || undefined}>
            <summary>Ajuster nos hypothèses</summary>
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
            return (
              <>
                <div className="simu-tete">
                  <div>
                    <p className="simu-label">{gain >= 0 ? "Ce que la carte peut vous rapporter" : "Perte estimée"}, chaque mois</p>
                    <p className={`simu-gros${gain < 0 ? " negatif" : ""}`}>
                      {gain >= 0 ? "+" : ""}<span data-testid="calc-gain">{eur(gain)}</span>
                    </p>
                    <p className="simu-an">soit {eurRond(gain * 12)} sur un an, cadeaux et abonnement déduits</p>
                  </div>
                  <Mascotte pose={gain > 0 ? "fete" : "dodo"} size={92} className="simu-ecureuil" />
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

                <ul className="simu-rassure" data-testid="calc-rassure">
                  <li>{PRICES.trialDays} jours pour essayer, sans carte bancaire</li>
                  <li>Pas de passage automatique en payant à la fin de l’essai</li>
                  <li>Ensuite, sans engagement : vous arrêtez quand vous voulez</li>
                </ul>
                <Link href="/inscription" className="btn accent large simu-cta">Lancer ma carte de fidélité <span className="fleche">→</span></Link>
                <p className="simu-note">Projection indicative, pas une garantie de résultat.</p>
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
