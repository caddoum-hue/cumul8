"use client";
import { useEffect } from "react";
import { canalDepuis, estCanal, estVariante, type Canal, type EtapeSite, type EtapeVariante } from "@/lib/mesure";

// Mesure d'audience sans cookie : le canal d'arrivée est gardé le temps de l'onglet (sessionStorage,
// effacé à sa fermeture) et chaque étape n'est comptée qu'une fois par onglet. Aucun identifiant.
const CLE = "c8_arrivee";

type Arrivee = { canal: Canal; code: string | null; campagne: string | null };

export function arrivee(): Arrivee | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(CLE) ?? "null");
    return v && estCanal(v.canal) ? v : null;
  } catch { return null; }
}

/** Variante du test A/B affichée sur la page d'accueil (posée par un script avant l'affichage), sinon rien. */
function variante(): string | undefined {
  const v = location.pathname === "/" ? document.documentElement.dataset.hv : undefined;
  return estVariante(v) ? v : undefined;
}

export function mesurer(etape: EtapeSite | EtapeVariante) {
  try {
    if (navigator.webdriver) return; // tests automatisés
    const dejaVu = `c8_${etape}`;
    if (sessionStorage.getItem(dejaVu)) return;
    sessionStorage.setItem(dejaVu, "1");
    const corps = JSON.stringify({ e: etape, c: arrivee()?.canal ?? "direct", v: variante() });
    if (!navigator.sendBeacon?.("/api/mesure", new Blob([corps], { type: "application/json" }))) {
      void fetch("/api/mesure", { method: "POST", body: corps, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
    }
  } catch { /* navigation privée stricte : on ne mesure pas */ }
}

// Zones du site reconnues sans toucher à leurs composants.
const ZONES: [string, EtapeSite | EtapeVariante][] = [
  ['[data-mesure="cta_apercu"]', "cta_apercu"],
  ['[data-mesure="cta_essai"]', "cta_essai"],
  ['[data-mesure="demo"], [data-testid="demo-card"]', "demo"],
  ['[data-mesure="simulateur"], #simulateur', "simulateur"],
  ['[data-mesure="inscription"]', "inscription_debut"],
];

// Pages commerciales seulement : rien n'est mesuré sur les cartes des clients finaux ni dans les espaces connectés.
const HORS_MESURE = /^\/(carte|e|manager|admin|sales|invitation|compte|auth|api)(\/|$)/;

export function Mesure() {
  useEffect(() => {
    if (HORS_MESURE.test(location.pathname)) return;
    try {
      const params = new URLSearchParams(location.search);
      const deja = arrivee();
      // Un nouveau lien suivi (UTM) remplace le canal ; sinon on garde celui de l'arrivée sur le site.
      if (!deja || params.has("utm_source")) {
        const a = canalDepuis(params, document.referrer, location.hostname);
        if (!deja || a.canal !== "direct") sessionStorage.setItem(CLE, JSON.stringify(a));
      }
    } catch { /* stockage indisponible */ }
    if (location.pathname === "/") mesurer("visite");

    const interaction = (ev: Event) => {
      const cible = ev.target instanceof Element ? ev.target : null;
      if (!cible) return;
      for (const [sel, etape] of ZONES) if (cible.closest(sel)) mesurer(etape);
      if (location.pathname === "/inscription" && cible.closest("form")) mesurer("inscription_debut");
    };
    const envoi = (ev: Event) => {
      const f = ev.target instanceof HTMLFormElement ? ev.target : null;
      if (f?.closest('[data-mesure="demande-demo"], #rendez-vous')) {
        mesurer("demande_demo");
        if (f.closest('[data-testid="form-apercu"]')) mesurer("demande_apercu");
      }
    };
    document.addEventListener("pointerdown", interaction, { passive: true, capture: true });
    document.addEventListener("focusin", interaction, { capture: true });
    document.addEventListener("submit", envoi, { capture: true });
    return () => {
      document.removeEventListener("pointerdown", interaction, { capture: true });
      document.removeEventListener("focusin", interaction, { capture: true });
      document.removeEventListener("submit", envoi, { capture: true });
    };
  }, []);
  return null;
}
