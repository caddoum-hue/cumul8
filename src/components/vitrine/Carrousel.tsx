"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pass } from "@/components/Pass";
import { CARTES_EXEMPLE, designExemple } from "@/lib/vitrine/cartes";
import { Ico } from "./Icones";

/**
 * Carrousel des cartes d'exemple (commerces fictifs). Défilement natif (doigt, molette, trackpad),
 * flèches, points et clavier (← →). Avance tout seul tant que personne n'y touche, sauf si l'utilisateur
 * a demandé de réduire les animations.
 */
export function Carrousel({ depart = 1 }: { depart?: number }) {
  const piste = useRef<HTMLDivElement>(null);
  const [actif, setActif] = useState(depart);
  const touche = useRef(false);
  const actifRef = useRef(depart);
  useEffect(() => { actifRef.current = actif; }, [actif]);

  const aller = useCallback((i: number, doux = true) => {
    const el = piste.current;
    const n = CARTES_EXEMPLE.length;
    const cible = el?.children[((i % n) + n) % n] as HTMLElement | undefined;
    if (!el || !cible) return;
    el.scrollTo({ left: cible.offsetLeft - (el.clientWidth - cible.offsetWidth) / 2, behavior: doux ? "smooth" : "auto" });
  }, []);

  // Position de départ, sans animation.
  useEffect(() => { aller(depart, false); }, [aller, depart]);

  // Carte au centre = carte active.
  useEffect(() => {
    const el = piste.current;
    if (!el) return;
    let raf = 0;
    const maj = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const milieu = el.scrollLeft + el.clientWidth / 2;
        let best = 0, dist = Infinity;
        Array.from(el.children).forEach((c, i) => {
          const h = c as HTMLElement;
          const d = Math.abs(h.offsetLeft + h.offsetWidth / 2 - milieu);
          if (d < dist) { dist = d; best = i; }
        });
        setActif(best);
      });
    };
    el.addEventListener("scroll", maj, { passive: true });
    window.addEventListener("resize", maj);
    return () => { el.removeEventListener("scroll", maj); window.removeEventListener("resize", maj); cancelAnimationFrame(raf); };
  }, []);

  // Défilement automatique discret, arrêté dès la première interaction.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (touche.current || document.hidden) return;
      aller(actifRef.current + 1);
    }, 4200);
    return () => clearInterval(t);
  }, [aller]);
  const stop = () => { touche.current = true; };

  const c = CARTES_EXEMPLE[actif];
  return (
    <div className="v-carrousel" onPointerDown={stop} onFocusCapture={stop} onWheel={stop}>
      <div ref={piste} className="v-piste" tabIndex={0} role="region" aria-roledescription="carrousel" aria-label="Exemples de cartes de fidélité"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); stop(); aller(actif + 1); }
          if (e.key === "ArrowLeft") { e.preventDefault(); stop(); aller(actif - 1); }
        }}>
        {CARTES_EXEMPLE.map((k, i) => (
          <div key={k.id} className={`v-carte${i === actif ? " actif" : ""}`} role="group" aria-roledescription="carte"
            aria-label={`${i + 1} sur ${CARTES_EXEMPLE.length} : ${k.metier}, ${k.nom}, exemple fictif`}
            onClick={() => { if (i !== actif) { stop(); aller(i); } }}>
            <Pass name={k.nom} color={k.bg} sector={k.icon} count={k.tampons} threshold={k.seuil} reward={k.cadeau}
              cardRef="EXEMPLE" animate={false} design={designExemple(k)} />
          </div>
        ))}
      </div>
      <div className="v-carrousel-bas">
        <button type="button" className="v-fleche" aria-label="Carte précédente" onClick={() => { stop(); aller(actif - 1); }}><Ico n="gauche" /></button>
        <div className="v-carrousel-info" aria-live="polite">
          <b>{c.metier}</b>
          <span>{c.regle} · {c.cadeau.toLowerCase()}</span>
        </div>
        <button type="button" className="v-fleche" aria-label="Carte suivante" onClick={() => { stop(); aller(actif + 1); }}><Ico n="droite" /></button>
      </div>
      <div className="v-points">
        {CARTES_EXEMPLE.map((k, i) => (
          <button key={k.id} type="button" aria-label={`Voir l’exemple ${k.metier}`} aria-current={i === actif} onClick={() => { stop(); aller(i); }} />
        ))}
      </div>
      <p className="v-mention">Commerces fictifs, cartes réalisées avec l’éditeur de Cumul8.</p>
    </div>
  );
}
