"use client";
import { useEffect, useState } from "react";
import { Pass } from "@/components/Pass";

// Démonstration animée du parcours client, en boucle : purement visuelle, aucun appel serveur.
const ETAPES = [
  { titre: "Il scanne le QR code", sous: "Avec l’appareil photo, au comptoir" },
  { titre: "Sa carte s’ouvre", sous: "Sans appli, sans nom ni téléphone" },
  { titre: "Votre équipe tamponne", sous: "Chaque tampon est validé au comptoir" },
  { titre: "Le cadeau se débloque", sous: "Tout seul, au bon tampon" },
  { titre: "Il ne revient pas ?", sous: "Une relance part sur son téléphone" },
] as const;

export type CarteParcours = {
  name: string; sector: string; color: string; threshold: number; reward: string;
  initiale: string; // lettre de l'icône de notification
  notif: string; // texte de la notification Wallet (scène 5)
};

const CAFE: CarteParcours = {
  name: "Café Moka", sector: "cafe", color: "#5B3A29", threshold: 10, reward: "Le 11e café offert", initiale: "M",
  notif: "Votre cadeau vous attend : le 11e café offert. Passez le récupérer !",
};
const DUREE = 3000;

export function ParcoursAnime({ qr, carte = CAFE }: { qr: string; carte?: CarteParcours }) {
  const { initiale, notif, ...CARTE } = carte;
  const avant = CARTE.threshold - 3;
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(false);
  const [mouvement, setMouvement] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const maj = () => setMouvement(!mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);

  useEffect(() => {
    if (pause || !mouvement) return;
    const t = window.setTimeout(() => setI((n) => (n + 1) % ETAPES.length), DUREE);
    return () => window.clearTimeout(t);
  }, [i, pause, mouvement]);

  const count = i <= 1 ? avant : i === 2 ? avant + 1 : CARTE.threshold;

  return (
    <div className="parcours" data-testid="parcours-anime" data-mesure="demo" onMouseEnter={() => setPause(true)} onMouseLeave={() => setPause(false)}
      onFocus={() => setPause(true)} onBlur={() => setPause(false)}>
      <div className="telephone parcours-tel" aria-hidden="true">
        <div className="ecran">
          {i === 0 && (
            <div className="pa-scene pa-scan" key="scan">
              <div className="pa-viseur">
                <div className="pa-affiche">
                  <small>Carte de fidélité</small><b>{CARTE.name}</b>
                  <div className="pa-qr" dangerouslySetInnerHTML={{ __html: qr }} />
                  <span>Scannez, c’est votre carte.</span>
                </div>
                <i className="pa-ligne" />
              </div>
              <p className="pa-bulle">QR code détecté · ouvrir la carte</p>
            </div>
          )}
          {i >= 1 && i <= 3 && (
            <div className="pa-scene" key="carte">
              <Pass {...CARTE} count={count} cardRef="7K2M4Q" animate={mouvement} />
              {i === 1 && <p className="pa-bulle pa-in">Bienvenue ! Votre carte est prête.</p>}
              {i === 2 && <p className="pa-toast pa-in"><b>+1 tampon</b>Validé par l’équipe · {avant + 1} / {CARTE.threshold}</p>}
              {i === 3 && <p className="pa-cadeau pa-in"><span aria-hidden="true">🎁</span><b>Cadeau débloqué</b>{CARTE.reward}</p>}
            </div>
          )}
          {i === 4 && (
            <div className="pa-scene pa-verrou" key="verrou">
              <div className="pa-heure"><span>mardi 16 décembre</span><strong>10:02</strong></div>
              <div className="ev-notif pa-in">
                <div className="ev-icone" style={{ background: CARTE.color }}>{initiale}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="ev-tete"><strong>{CARTE.name}</strong><span>maintenant</span></div>
                  <div className="ev-texte">{notif}</div>
                </div>
              </div>
              <p className="pa-wallet">Via Apple Wallet ou Google Wallet</p>
            </div>
          )}
        </div>
      </div>
      <p className="parcours-legende" aria-hidden="true">{i + 1}. {ETAPES[i].titre} <small>· {ETAPES[i].sous}</small></p>
      <ol className="parcours-etapes">
        {ETAPES.map((e, n) => (
          <li key={e.titre}>
            <button type="button" aria-current={n === i ? "step" : undefined} onClick={() => setI(n)}>
              <span className="pe-num">{n + 1}</span>
              <span><b>{e.titre}</b><small>{e.sous}</small></span>
              {n === i && mouvement && !pause && <i className="pe-barre" style={{ animationDuration: `${DUREE}ms` }} />}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
