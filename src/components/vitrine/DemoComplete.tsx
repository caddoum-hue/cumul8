"use client";
import { useState } from "react";
import { Pass } from "@/components/Pass";
import { CARTES_EXEMPLE, designExemple } from "@/lib/vitrine/cartes";
import { Notif } from "./Notif";
import { Ico } from "./Icones";

// Démonstration complète, côté client ET côté comptoir. Tout se passe dans le navigateur : rien n'est envoyé.
// L'écran « équipe » reprend les libellés réels du scanner de Cumul8.
export function DemoComplete() {
  const [id, setId] = useState(CARTES_EXEMPLE[0].id);
  const c = CARTES_EXEMPLE.find((x) => x.id === id)!;
  const seuil = Math.min(c.seuil, 6);
  const [n, setN] = useState(seuil - 2);
  const [cadeau, setCadeau] = useState(0);
  const [scanne, setScanne] = useState(false);
  const [retour, setRetour] = useState<{ t: string; ok?: boolean } | null>(null);
  const [notif, setNotif] = useState<string | null>(null);

  const choisir = (k: string) => { const x = CARTES_EXEMPLE.find((y) => y.id === k)!; setId(k); setN(Math.min(x.seuil, 6) - 2); setCadeau(0); setScanne(false); setRetour(null); setNotif(null); };
  const confirmer = () => {
    const m = n + 1;
    if (m >= seuil) { setN(m - seuil); setCadeau((g) => g + 1); setRetour({ t: `Tampon ajouté. Cadeau débloqué : ${c.cadeau.toLowerCase()} !`, ok: true });
      setNotif(`Bravo ! Votre cadeau vous attend : ${c.cadeau.toLowerCase()}.`); }
    else { setN(m); setRetour({ t: `Tampon ajouté : ${m} / ${seuil}.`, ok: true }); setNotif(null); }
  };
  const remettre = () => { setCadeau((g) => g - 1); setRetour({ t: `Cadeau remis : ${c.cadeau.toLowerCase()}.`, ok: true }); setNotif(null); };

  return (
    <div data-mesure="demo">
      <div className="v-demo-choix" role="group" aria-label="Choisir un commerce d’exemple" style={{ maxWidth: 900, marginInline: "auto" }}>
        {CARTES_EXEMPLE.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => choisir(x.id)}>{x.metier}</button>)}
      </div>
      <div className="v-demo-duo">
        <div className="v-demo-boite">
          <p className="v-demo-role">Téléphone de votre client</p>
          <Pass key={c.id} name={c.nom} color={c.bg} sector={c.icon} count={n} threshold={seuil} reward={c.cadeau} cardRef="DÉMO" design={designExemple(c)} />
          {cadeau > 0 && <div className="v-cadeau-dispo"><Ico n="cadeau" size={18} />Cadeau disponible : {c.cadeau.toLowerCase()}</div>}
          {notif && <div style={{ marginTop: 12 }}><Notif carte={c} texte={notif} entre cle={notif + cadeau} /></div>}
          <p className="v-mention" style={{ textAlign: "left" }}>{c.regle}. Le client montre sa carte au comptoir.</p>
        </div>
        <div className="v-demo-boite v-comptoir">
          <p className="v-demo-role">Écran de votre équipe</p>
          {!scanne ? (
            <div className="v-scan-attente">
              <div className="mv-viseur" style={{ margin: "8px auto 18px" }}><span style={{ color: "#60A5FA" }}><Ico n="check" size={34} /></span></div>
              <p className="doux" style={{ textAlign: "center" }}>Le vendeur ouvre le scanner sur le téléphone de la boutique et vise la carte du client.</p>
              <button type="button" className="v-btn principal" style={{ width: "100%", marginTop: 18 }} onClick={() => { setScanne(true); setRetour(null); }}>Scanner la carte</button>
            </div>
          ) : (
            <div>
              <div className="v-comptoir-tete"><small>Carte n° DÉMO</small><b>{n} / {seuil} <span>tampons</span></b>
                <div className="barre"><i style={{ width: `${(n / seuil) * 100}%` }} /></div></div>
              <div role="status" aria-live="polite">{retour && <p className={`alert ${retour.ok ? "ok" : ""}`} style={{ margin: "12px 0 0" }}>{retour.t}</p>}</div>
              <div className="v-demo-actions" style={{ marginTop: 14 }}>
                <button type="button" className="v-btn principal" onClick={confirmer}>Achat confirmé : ajouter 1 tampon</button>
                {cadeau > 0 && <button type="button" className="v-btn secondaire" onClick={remettre}>Remettre le cadeau</button>}
                <button type="button" className="v-btn secondaire" onClick={() => { setScanne(false); setRetour(null); }}>Client suivant</button>
              </div>
            </div>
          )}
          <button type="button" className="lien" style={{ background: "none", border: 0, font: "inherit", cursor: "pointer", marginTop: 16, padding: 0 }} onClick={() => choisir(id)}>Recommencer la démo</button>
        </div>
      </div>
      <p className="v-mention" style={{ marginTop: 18 }}>Simulation dans votre navigateur, commerces fictifs. Le message affiché après le cadeau illustre une notification Wallet ; dans Cumul8, le rappel automatique part quelques jours plus tard si le cadeau n’est pas récupéré.</p>
    </div>
  );
}
