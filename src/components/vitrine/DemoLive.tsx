"use client";
import Link from "next/link";
import { useState } from "react";
import { Pass } from "@/components/Pass";
import { carteExemple, designExemple } from "@/lib/vitrine/cartes";
import { Ico } from "./Icones";

// Démonstration locale : rien n'est envoyé au serveur. Seuil réduit pour arriver vite au cadeau.
const CHOIX = [
  { id: "coffee", label: "Café", seuil: 5, depart: 2, cadeau: "Un café offert" },
  { id: "barber", label: "Barber", seuil: 5, depart: 2, cadeau: "Une coupe offerte" },
  { id: "onglerie", label: "Onglerie", seuil: 5, depart: 2, cadeau: "Une pose offerte" },
  { id: "burger", label: "Burger", seuil: 5, depart: 2, cadeau: "Un menu offert" },
];

const ETAPES = ["Voir la carte", "Simuler un passage", "Obtenir un tampon", "Débloquer la récompense", "Utiliser la récompense"];

export function DemoLive({ lienComplet = true }: { lienComplet?: boolean }) {
  const [k, setK] = useState(0);
  const ch = CHOIX[k];
  const carte = carteExemple(ch.id);
  const [tampons, setTampons] = useState(ch.depart);
  const [cadeaux, setCadeaux] = useState(0);
  const [etape, setEtape] = useState(1); // nombre d'étapes faites
  const [msg, setMsg] = useState<string | null>(null);
  const [gagne, setGagne] = useState(false);

  const choisir = (i: number) => { setK(i); setTampons(CHOIX[i].depart); setCadeaux(0); setEtape(1); setMsg(null); setGagne(false); };
  const passage = () => {
    const n = tampons + 1;
    if (n >= ch.seuil) {
      setTampons(n - ch.seuil); setCadeaux((c) => c + 1); setGagne(true); setEtape((e) => Math.max(e, 4));
      setMsg(`Carte complète : ${ch.cadeau.toLowerCase()} à récupérer.`);
    } else {
      setTampons(n); setGagne(false); setEtape((e) => Math.max(e, 3));
      setMsg(`+1 tampon validé par l’équipe. Encore ${ch.seuil - n} avant le cadeau.`);
    }
  };
  const utiliser = () => { setCadeaux((c) => c - 1); setGagne(false); setEtape(5); setMsg("Cadeau remis au comptoir. La carte continue."); };

  return (
    <div className="v-demo">
      <div>
        <span className="v-kicker">Démo interactive</span>
        <h2>Essayez la carte, <span className="accent">comme un client.</span></h2>
        <p className="doux" style={{ marginTop: 16, fontSize: "1.1rem" }}>Sans inscription. Choisissez un commerce et vivez un passage en caisse, du tampon au cadeau.</p>
        <ol className="v-demo-etapes" aria-label="Étapes de la démo">
          {ETAPES.map((e, i) => <li key={e} className={i < etape ? "fait" : ""}>{e}</li>)}
        </ol>
        {lienComplet && <p style={{ marginTop: 22 }}><Link className="lien" href="/demo">Voir la démo complète, côté client et côté comptoir</Link></p>}
      </div>
      <div className="v-demo-boite" data-mesure="demo" data-testid="demo-card">
        <div className="v-demo-choix" role="group" aria-label="Choisir un commerce d’exemple">
          {CHOIX.map((c, i) => <button key={c.id} type="button" aria-pressed={i === k} onClick={() => choisir(i)}>{c.label}</button>)}
        </div>
        <Pass key={ch.id} name={carte.nom} color={carte.bg} sector={carte.icon} count={tampons} threshold={ch.seuil} reward={ch.cadeau}
          cardRef="DÉMO" design={designExemple(carte)} progressTestId="demo-progress" />
        {cadeaux > 0 && <div className="v-cadeau-dispo"><Ico n="cadeau" size={18} />{cadeaux > 1 ? `${cadeaux} cadeaux disponibles` : "Cadeau disponible"}</div>}
        <div role="status" aria-live="polite" className={`v-demo-statut${gagne ? " gagne" : ""}`}>
          {msg ?? `${carte.regle}. Touchez « Simuler un passage ».`}
        </div>
        <div className="v-demo-actions">
          <button type="button" className="v-btn principal" onClick={passage}>Simuler un passage</button>
          <div className="ligne">
            <button type="button" className="v-btn secondaire" onClick={utiliser} disabled={cadeaux === 0}>Utiliser le cadeau</button>
            <button type="button" className="v-btn secondaire" onClick={() => choisir(k)}>Recommencer</button>
          </div>
        </div>
        <p className="v-mention">Simulation dans votre navigateur. En vrai, seul votre personnel valide les tampons.</p>
      </div>
    </div>
  );
}
