"use client";
import Link from "next/link";
import { useState } from "react";
import { PRICES, euros, yearlySavingCents } from "@/lib/pricing";
import { TVA_MENTION } from "@/lib/legal";
import { Ico } from "./Icones";
import { NOUVEAUTES } from "@/lib/vitrine/offre";

// Seule source des prix : src/lib/pricing.ts (aucun montant écrit en dur ici).
const parMois = euros(Math.floor(PRICES.yearlyCents / 12)); // 199 € / 12 = 16,58 €
const moisOfferts = Math.round(yearlySavingCents / PRICES.monthlyCents); // 2

export const INCLUS: [string, string][] = [
  ["Votre carte à vos couleurs", "Logo, photo, couleurs, tampons et récompense."],
  ["Apple Wallet et Google Wallet", "Ou simplement dans le navigateur, sans appli."],
  ["Messages et relances", NOUVEAUTES.groupes ? "Offres à tous ou à un groupe, relances automatiques." : "Offre du jour, rappel du cadeau, relance des absents."],
  ["Scanner au comptoir", "Sur le téléphone de toute votre équipe."],
  ["Affiche A5 avec QR code", "Prête à imprimer, générée pour vous."],
  ["Tableau de bord et exports", "Retours clients, cadeaux, historique en CSV."],
];

export function Tarif({ titreNiveau = 3 }: { titreNiveau?: 2 | 3 }) {
  const [annuel, setAnnuel] = useState(false);
  const T = titreNiveau === 2 ? "h2" : "h3";
  return (
    <div>
      <div className="v-tarif">
        <div className="v-tarif-g">
          <div className="v-periode" role="group" aria-label="Périodicité">
            <button type="button" aria-pressed={!annuel} onClick={() => setAnnuel(false)}>Mensuel</button>
            <button type="button" aria-pressed={annuel} onClick={() => setAnnuel(true)}>Annuel <span className="eco">{moisOfferts} mois offerts</span></button>
          </div>
          <div className="v-montant" aria-live="polite">
            <b>{annuel ? euros(PRICES.yearlyCents) : euros(PRICES.monthlyCents)}</b>
            <span>{annuel ? "par an, par établissement" : "par mois, par établissement"}</span>
          </div>
          <p className="detail">
            {annuel
              ? <>Payé en une fois, soit environ <strong>{parMois} par mois</strong>. <strong>{euros(yearlySavingCents)} d’économie</strong> par rapport à douze mensualités : l’équivalent de {moisOfferts} mois offerts.</>
              : <>Facturé chaque mois. <strong>Sans engagement</strong> : vous arrêtez quand vous voulez, l’accès reste ouvert jusqu’à la fin du mois payé.</>}
          </p>
          <Link className="v-btn principal" href="/inscription" data-mesure="cta_essai">Créer ma carte gratuitement <span className="fl"><Ico n="fleche" size={16} /></span></Link>
          <div className="conditions">
            <span><Ico n="check" size={15} />{PRICES.trialDays} jours gratuits, sans carte bancaire. Rien n’est facturé à la fin de l’essai : vous choisissez de continuer ou non.</span>
            <span><Ico n="check" size={15} />{annuel
              ? "Renouvelé chaque année, avec un rappel par email au moins 30 jours avant. Résiliable avant l’échéance depuis votre espace."
              : "Renouvelé chaque mois. Résiliable à tout moment depuis votre espace."}</span>
          </div>
        </div>
        <div className="v-tarif-d">
          <T className="v-inclus-titre">Tout est inclus</T>
          <ul className="v-inclus">
            {INCLUS.map(([t, d]) => (
              <li key={t}><Ico n="check" size={18} /><div><b>{t}</b><span>{d}</span></div></li>
            ))}
          </ul>
        </div>
      </div>
      <p className="v-tva">Prix par établissement, sans TVA à ajouter ({TVA_MENTION}). <Link className="lien" href="/cgv">Conditions générales de vente</Link></p>
    </div>
  );
}
