"use client";
import { useState } from "react";
import { Pass } from "@/components/Pass";
import { carteExemple, designExemple } from "@/lib/vitrine/cartes";
import { Notif } from "./Notif";

const STYLES = ["coffee", "pizzeria", "matcha", "barber", "onglerie"];

/** Les trois étapes, avec de vrais rendus de carte. La première se manipule (nuancier). */
export function Etapes({ qr }: { qr: string }) {
  const [s, setS] = useState(0);
  const c = carteExemple(STYLES[s]);
  const cafe = carteExemple("coffee");
  return (
    <div className="v-etapes">
      <div className="v-etape v-apparait">
        <div className="scene">
          <div className="v-nuancier" role="group" aria-label="Essayer un style de carte">
            {STYLES.map((id, i) => {
              const k = carteExemple(id);
              return <button key={id} type="button" aria-pressed={i === s} aria-label={`Style ${k.metier}`} style={{ background: k.bg }} onClick={() => setS(i)} />;
            })}
          </div>
          <div style={{ width: 250, marginTop: 70 }}>
            <Pass key={c.id} name={c.nom} color={c.bg} sector={c.icon} count={3} threshold={c.seuil} reward={c.cadeau} animate={false} design={designExemple(c)} />
          </div>
        </div>
        <div className="txt"><span className="num">01</span><h3>Créez votre carte.</h3><p>Votre logo, vos couleurs, vos récompenses.</p></div>
      </div>
      <div className="v-etape v-apparait">
        <div className="scene">
          <div className="v-mini-affiche">
            <small>Carte de fidélité</small>
            <b>Grain d’Or</b>
            <div className="q" dangerouslySetInnerHTML={{ __html: qr }} />
            <p>Scannez, c’est votre carte.</p>
          </div>
        </div>
        <div className="txt"><span className="num">02</span><h3>Vos clients la récupèrent.</h3><p>Un QR code suffit pour rejoindre votre programme. Sans appli, sans mot de passe.</p><p className="v-mention" style={{ textAlign: "left" }}>Exemple : ce QR code ouvre la démo de Cumul8.</p></div>
      </div>
      <div className="v-etape v-apparait">
        <div className="scene" style={{ padding: "0 18px", alignContent: "center" }}>
          <div style={{ width: "100%", maxWidth: 300 }}>
            <Notif carte={cafe} texte="Plus que 2 tampons avant votre café offert. À demain ?" quand="hier" />
            <Notif carte={cafe} texte="Votre café offert vous attend toujours !" />
          </div>
        </div>
        <div className="txt"><span className="num">03</span><h3>Donnez-leur envie de revenir.</h3><p>Récompenses, offres et rappels automatiques.</p></div>
      </div>
    </div>
  );
}
