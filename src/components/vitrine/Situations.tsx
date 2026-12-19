"use client";
import { useState } from "react";
import { carteExemple } from "@/lib/vitrine/cartes";
import { Notif, Telephone } from "./Notif";
import { NOUVEAUTES } from "@/lib/vitrine/offre";

const SITUATIONS = [
  { q: "Un mardi un peu trop calme ?", r: NOUVEAUTES.groupes ? "Envoyez une offre du jour à tous vos habitués, ou seulement aux plus réguliers." : "Envoyez une offre du jour à vos habitués, en deux minutes.", carte: "coffee",
    notif: "Aujourd’hui, un cookie offert avec votre latte.", heure: "10:02" },
  { q: "Une cliente pas revenue depuis 30 jours ?", r: "La relance automatique part toute seule, une fois, au délai que vous avez choisi.", carte: "institut",
    notif: "Cela fait un moment ! Votre prochain rendez-vous vous rapproche de votre récompense.", heure: "10:00" },
  { q: "Une nouveauté à faire découvrir ?", r: "Annoncez-la directement sur le téléphone de vos habitués.", carte: "burger",
    notif: "Notre nouveau smash burger est disponible dès aujourd’hui.", heure: "11:30" },
  { q: "Un cadeau oublié ?", r: "Cumul8 rappelle à votre client que sa récompense l’attend.", carte: "coffee",
    notif: "Votre café offert vous attend toujours !", heure: "10:00" },
  ...(NOUVEAUTES.anniversaire ? [{ q: "C’est bientôt son anniversaire ?", r: "Si votre client a donné sa date, Cumul8 lui souhaite pour vous, avec le cadeau que vous avez choisi.", carte: "brunch",
    notif: "Joyeux anniversaire Léa ! Un jus pressé vous attend chez nous cette semaine.", heure: "10:00" }] : []),
];

export function Situations() {
  const [i, setI] = useState(0);
  const s = SITUATIONS[i];
  return (
    <div className="v-situations">
      <div>
        <div className="v-sit-liste" role="tablist" aria-label="Situations">
          {SITUATIONS.map((x, k) => (
            <button key={x.q} type="button" role="tab" id={`sit-${k}`} aria-selected={k === i} aria-controls="sit-tel" className="v-sit" onClick={() => setI(k)}
              onKeyDown={(e) => {
                const n = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
                if (!n) return;
                e.preventDefault();
                const j = (k + n + SITUATIONS.length) % SITUATIONS.length;
                setI(j);
                document.getElementById(`sit-${j}`)?.focus();
              }}
              tabIndex={k === i ? 0 : -1}>
              <span className="q">{x.q}</span>
              <span className="r">{x.r}</span>
            </button>
          ))}
        </div>
        <p className="v-note">Exemples de messages de commerces fictifs. Les notifications arrivent sur les téléphones des clients qui ont ajouté votre carte à Apple Wallet ou Google Wallet, si leurs réglages de notifications le permettent.</p>
      </div>
      <div id="sit-tel" role="tabpanel" aria-labelledby={`sit-${i}`}>
        <Telephone heure={s.heure} label={`Exemple de notification : ${s.notif}`}>
          <Notif carte={carteExemple(s.carte)} texte={s.notif} entre cle={`n${i}`} />
        </Telephone>
      </div>
    </div>
  );
}
