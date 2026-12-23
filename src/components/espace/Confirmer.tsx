"use client";
import "./confirmer.css";
import { useCallback, useEffect, useRef, useState } from "react";

type Demande = {
  titre: string; texte?: React.ReactNode; oui: string; non?: string; danger?: boolean;
  /** Champ obligatoire (ex. motif d'annulation). */
  champ?: { label: string; exemple?: string; min?: number };
};
type EnCours = Demande & { repondre: (v: string | null) => void };

/** Confirmation moderne à la place des boîtes du navigateur : `await confirmer(...)` rend la saisie, "" si confirmé sans champ, ou null si annulé. */
export function useConfirmer(): [React.ReactNode, (d: Demande) => Promise<string | null>] {
  const [d, setD] = useState<EnCours | null>(null);
  const confirmer = useCallback((x: Demande) => new Promise<string | null>((repondre) => setD({ ...x, repondre })), []);
  const fin = (v: string | null) => { d?.repondre(v); setD(null); };
  return [d ? <Boite key={d.titre} d={d} fin={fin} /> : null, confirmer];
}

function Boite({ d, fin }: { d: EnCours; fin: (v: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [valeur, setValeur] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  const min = d.champ?.min ?? 3;
  return (
    <dialog ref={ref} className="g-dialogue" aria-labelledby="g-dlg-titre" onCancel={(e) => { e.preventDefault(); fin(null); }}
      onClick={(e) => { if (e.target === ref.current) fin(null); }}>
      <form onSubmit={(e) => { e.preventDefault(); fin(valeur.trim()); }}>
        <h2 id="g-dlg-titre">{d.titre}</h2>
        {d.texte && <p className="muted">{d.texte}</p>}
        {d.champ && (
          <>
            <label htmlFor="g-dlg-champ">{d.champ.label}</label>
            <input id="g-dlg-champ" autoFocus value={valeur} onChange={(e) => setValeur(e.target.value)} placeholder={d.champ.exemple} maxLength={300} autoComplete="off" />
          </>
        )}
        <div className="g-dialogue-actions">
          <button type="button" className="btn secondaire" onClick={() => fin(null)}>{d.non ?? "Annuler"}</button>
          <button className={`btn${d.danger ? " danger" : ""}`} disabled={Boolean(d.champ) && valeur.trim().length < min}>{d.oui}</button>
        </div>
      </form>
    </dialog>
  );
}
