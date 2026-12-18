"use client";
import { useState, useSyncExternalStore } from "react";
import { CANAUX_INSCRIPTION, NOM_CANAL_INSCRIPTION } from "@/lib/mesure";
import { arrivee } from "@/components/Mesure";

// « Comment avez-vous connu Cumul8 ? » : facultatif, visible et modifiable par le gérant.
// Pré-rempli quand il arrive par un lien suivi (Instagram, TikTok, email, QR code, commercial…).
const rien = () => () => {};

function parDefaut() {
  const a = arrivee();
  if (!a) return { canal: "", code: "", campagne: "" };
  const canal = (CANAUX_INSCRIPTION as string[]).includes(a.canal) ? a.canal : a.canal === "autre_site" ? "autre" : "";
  return { canal, code: a.code ?? "", campagne: a.campagne ?? "" };
}

export function SourceFields() {
  // Lu seulement côté navigateur (sessionStorage), après l'hydratation.
  const monte = useSyncExternalStore(rien, () => true, () => false);
  const [choixCanal, setCanal] = useState<string | null>(null);
  const [choixCode, setCode] = useState<string | null>(null);
  const defaut = monte ? parDefaut() : { canal: "", code: "", campagne: "" };
  const canal = choixCanal ?? defaut.canal;
  const code = choixCode ?? defaut.code;
  const campagne = defaut.campagne;
  const avecCode = canal === "commercial" || canal === "partenaire";
  return (
    <>
      <div>
        <label htmlFor="acq_canal">Comment avez-vous connu Cumul8 ? <span className="muted">(facultatif)</span></label>
        <select id="acq_canal" name="acq_canal" value={canal} onChange={(e) => setCanal(e.target.value)}>
          <option value="">Choisir…</option>
          {CANAUX_INSCRIPTION.map((c) => <option key={c} value={c}>{NOM_CANAL_INSCRIPTION[c]}</option>)}
        </select>
      </div>
      {avecCode && (
        <div>
          <label htmlFor="acq_code">Code du commercial ou du partenaire <span className="muted">(facultatif)</span></label>
          <input id="acq_code" name="acq_code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={24} autoComplete="off" />
        </div>
      )}
      <input type="hidden" name="acq_campagne" value={campagne} />
    </>
  );
}
