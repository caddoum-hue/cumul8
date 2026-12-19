"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { METIERS, METIER_PAR_DEFAUT, type Metier } from "@/lib/metiers";
import { ADOPTION_DEFAUT, SCENARIOS, UTILISATION_DEFAUT, pointMort, scenario, type Hypotheses } from "@/lib/simulation";
import { PRICES } from "@/lib/pricing";
import { Mascotte } from "@/components/Logo";

const eur = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const signe = (v: number) => (Math.round(v) > 0 ? "+" : Math.round(v) < 0 ? "−" : "") + eur(Math.abs(v));
const txt = (v: number) => String(v).replace(".", ",");
const nb = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));
const pct = (v: number) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;

type Cle = keyof Hypotheses;
type Champ = { k: Cle; label: (m: Metier) => string; aide: (m: Metier) => string; min?: number; max?: number; entier?: boolean };

const PRINCIPAUX: Champ[] = [
  { k: "clientsJour", label: () => "Clients par jour", aide: () => "Une journée normale, tous clients confondus.", min: 0, entier: true },
  { k: "P", label: () => "Ticket moyen (€)", aide: () => "Ce que dépense un client à chaque passage." },
  { k: "M", label: (m) => `Marge par ${m.unite} (€)`, aide: () => "Ce qui vous reste une fois la marchandise payée." },
  { k: "adoption", label: () => "Habitués qui prennent la carte (%)", aide: () => "Hypothèse Cumul8 : 30 %. Mettez votre estimation.", max: 100 },
];
const AVANCES: Champ[] = [
  { k: "habitues", label: () => "Part des passages faits par des habitués (%)", aide: () => "", max: 100 },
  { k: "jours", label: () => "Jours d’ouverture par mois", aide: () => "", min: 1, max: 31, entier: true },
  { k: "S", label: (m) => `Tampons pour obtenir ${m.cadeau}`, aide: () => "", min: 1, entier: true },
  { k: "C", label: (m) => `Coût de ${m.cadeau} pour vous (€)`, aide: () => "Le prix de revient, pas le prix de vente." },
  { k: "util", label: () => "Cadeaux gagnés réellement utilisés (%)", aide: () => "Mettez 100 % pour le cas le plus coûteux.", max: 100 },
  { k: "A", label: () => "Abonnement Cumul8 (€ par mois)", aide: () => "19,90 € au mois, ou 16,58 € par mois en annuel." },
  { k: "B", label: () => "Cartes papier que vous n’imprimez plus (€ par mois)", aide: () => "0 si vous n’en aviez pas." },
];

function valeursDe(m: Metier, garder?: Record<Cle, string>): Record<Cle, string> {
  return {
    clientsJour: txt(m.clientsJour), habitues: txt(m.habitues), P: txt(m.P), jours: txt(m.jours), M: txt(m.M), S: txt(m.S), C: txt(m.C),
    adoption: garder?.adoption ?? txt(ADOPTION_DEFAUT), util: garder?.util ?? txt(UTILISATION_DEFAUT),
    A: garder?.A ?? txt(PRICES.monthlyCents / 100), B: garder?.B ?? "0",
  };
}

export function Calculator({ metierInitial }: { metierInitial?: string }) {
  const depart = METIERS.find((m) => m.id === metierInitial) ?? METIER_PAR_DEFAUT;
  const [metier, setMetier] = useState<Metier>(depart);
  const [raw, setRaw] = useState<Record<Cle, string>>(() => valeursDe(depart));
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

  const v = useMemo(() => Object.fromEntries(Object.entries(raw).map(([k, s]) => [k, nb(s)])) as Hypotheses, [raw]);
  const erreurs: Partial<Record<Cle, string>> = {};
  for (const f of [...PRINCIPAUX, ...AVANCES]) {
    const x = v[f.k];
    if (!Number.isFinite(x) || x < (f.min ?? 0) || (f.entier && !Number.isInteger(x))) {
      erreurs[f.k] = f.entier ? `Nombre entier, ${f.min ?? 0} au minimum.` : "Nombre positif.";
    } else if (f.max !== undefined && x > f.max) erreurs[f.k] = `Maximum ${f.max}.`;
  }
  const valide = Object.keys(erreurs).length === 0;
  const sc = valide ? SCENARIOS.map((h) => scenario(v, h)) : null;
  const pm = valide ? pointMort(v) : null;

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
  const ligne = (label: React.ReactNode, f: (s: NonNullable<typeof sc>[number]) => React.ReactNode, cls = "", id?: string) => (
    <tr className={cls}>
      <th scope="row">{label}</th>
      {sc!.map((s) => <td key={s.hausse} data-testid={id ? `${id}-${s.hausse}` : undefined}>{f(s)}</td>)}
    </tr>
  );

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
          <div className="simu-etape">2. Vos chiffres</div>
          <p className="small muted" style={{ margin: "-4px 0 10px" }} data-testid="calc-exemple">
            Valeurs de départ : un exemple de {metier.nom.toLowerCase()} choisi par Cumul8, pas une moyenne du secteur. Remplacez-les par vos chiffres.
          </p>
          <div className="simu-principaux">{PRINCIPAUX.map(champ)}</div>

          <details className="simu-avance" open={avanceEnErreur || undefined}>
            <summary>Ajuster les autres hypothèses</summary>
            {AVANCES.map(champ)}
          </details>

          <div className="simu-projection" data-testid="calc-projection">
            <b>Comment on calcule</b>
            <p className="small">
              On ne compte que les habitués qui prennent la carte. Les cadeaux sont payés sur tous leurs passages, même ceux
              qui auraient eu lieu sans carte. Le résultat se lit en <b>marge</b> : le chiffre d’affaires en plus n’est pas un bénéfice.
            </p>
          </div>
        </div>

        <div role="status" aria-live="polite" className="simu-resultat" ref={resultat}>
          {sc ? (
            <>
              <div className="simu-tete">
                <p className="simu-label">3. Trois scénarios, chaque mois</p>
                <p className="simu-an" style={{ marginBottom: 10 }}>Selon que les porteurs de carte reviennent pareil, 3 % ou 5 % plus souvent.</p>
                <Mascotte pose={sc[2].resultat > 0 ? "fete" : "dodo"} size={72} className="simu-ecureuil" />
              </div>
              <div className="simu-table-wrap">
                <table className="simu-table" data-testid="calc-scenarios">
                  <colgroup><col className="poste" /><col /><col /><col /></colgroup>
                  <thead>
                    <tr><th scope="col"><span className="visually-hidden">Poste</span></th>{sc.map((s) => <th key={s.hausse} scope="col">+{s.hausse} %<small>de passages</small></th>)}</tr>
                  </thead>
                  <tbody>
                    {ligne(<>{metier.unites[0].toUpperCase() + metier.unites.slice(1)} en plus</>, (s) => Math.round(s.passagesEnPlus))}
                    {ligne(<>Chiffre d’affaires en plus<small>pour info, pas un bénéfice</small></>, (s) => eur(s.ca), "info", "calc-ca")}
                    {ligne("Marge en plus", (s) => signe(s.marge), "", "calc-marge")}
                    {ligne(<>Cadeaux offerts<small>{metier.cadeau}</small></>, (s) => <>−{eur(s.cadeaux)}<small>{Math.round(s.cadeauxNb)} cadeaux</small></>, "", "calc-cadeaux")}
                    {ligne("Abonnement Cumul8", (s) => `−${eur(s.abonnement)}`)}
                    {v.B > 0 && ligne("Cartes papier en moins", (s) => `+${eur(s.economie)}`)}
                    {ligne("Résultat net", (s) => (
                      <span className={Math.round(s.resultat) < 0 ? "neg" : Math.round(s.resultat) > 0 ? "pos" : ""}>
                        {signe(s.resultat)}<small>{Math.round(s.resultat) < 0 ? "perte" : Math.round(s.resultat) > 0 ? "gain" : "équilibre"}</small>
                      </span>
                    ), "total", "calc-resultat")}
                  </tbody>
                </table>
              </div>
              <p className="simu-seuil" data-testid="calc-seuil">
                {pm === null
                  ? <>Avec ces réglages, chaque {metier.unite} en plus coûte autant ou plus en cadeau qu’il ne laisse de marge : baissez le coût du cadeau ou montez le nombre de tampons.</>
                  : pm === 0
                    ? <>Avec ces réglages, la carte est rentable même sans passage en plus.</>
                    : <>Point d’équilibre : il faut environ <b>{pct(pm)} de passages en plus</b> chez les porteurs de carte pour couvrir les cadeaux et l’abonnement.{pm > 20 && " C’est beaucoup : ajustez le cadeau ou le nombre de tampons."}</>}
              </p>
              <ul className="simu-rassure" data-testid="calc-rassure">
                <li>{PRICES.trialDays} jours pour essayer, sans carte bancaire</li>
                <li>Pas de passage automatique en payant à la fin de l’essai</li>
                <li>Votre tableau de bord montre combien de clients reviennent vraiment</li>
              </ul>
              <Link href="/inscription" className="btn accent large simu-cta">Tester avec mes vrais clients <span className="fleche">→</span></Link>
              <p className="simu-note">Simulation indicative à partir de vos hypothèses, pas une promesse de résultat.</p>
            </>
          ) : <p className="alert err">Corrigez les champs signalés.</p>}
        </div>
      </div>

      {sc && (
        <div className={`simu-barre${barre ? " visible" : ""}`} aria-hidden={!barre}>
          <span>{sc.map((s) => `${s.hausse} % : ${signe(s.resultat)}`).join(" · ")}</span>
          <button type="button" tabIndex={barre ? 0 : -1} onClick={() => resultat.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>Détail</button>
        </div>
      )}
    </div>
  );
}
