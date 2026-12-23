"use client";
import { useActionState, useState, useTransition } from "react";
import { useConfirmer } from "@/components/espace/Confirmer";
import { addCounterStaff, createCounterPairing, pairThisDevice, removeCounterStaff, revokeCounterDevice } from "../../actions";

type State = { error?: string; ok?: string } | undefined;

function Status({ state }: { state: State }) {
  return (
    <div role="status" aria-live="polite">
      {state?.error && <p className="alert err">{state.error}</p>}
      {state?.ok && <p className="alert ok">{state.ok}</p>}
    </div>
  );
}

export function AddStaffForm({ estId }: { estId: string }) {
  const [state, action, pending] = useActionState(addCounterStaff, undefined);
  return (
    <form action={action} className="comptoir-ajout" data-testid="comptoir-ajout">
      <input type="hidden" name="est" value={estId} />
      <div>
        <label htmlFor="cpt-label">Prénom</label>
        <input id="cpt-label" name="label" maxLength={40} required autoComplete="off" />
      </div>
      <div>
        <label htmlFor="cpt-pin">Code (4 chiffres)</label>
        <input id="cpt-pin" name="pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required autoComplete="off" />
      </div>
      <button className="btn" disabled={pending}>{pending ? "Ajout…" : "Ajouter"}</button>
      <Status state={state} />
    </form>
  );
}

export function RemoveButton({ estId, kind, id, label }: { estId: string; kind: "staff" | "device"; id: string; label: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [boite, confirmer] = useConfirmer();
  return (
    <>
      {boite}
      <button type="button" className="btn secondaire compact" disabled={pending} aria-label={label}
        onClick={async () => {
          const ok = await confirmer(kind === "staff"
            ? { titre: "Retirer ce code ?", texte: "L’historique de ses tampons est conservé.", oui: "Retirer le code", danger: true }
            : { titre: "Délier cette tablette ?", texte: "Il faudra un nouveau code pour la relier.", oui: "Délier", danger: true });
          if (ok === null) return;
          start(async () => {
            const r = kind === "staff" ? await removeCounterStaff(estId, id) : await revokeCounterDevice(estId, id);
            setErr(r.ok ? null : r.error);
          });
        }}>{kind === "staff" ? "Retirer" : "Délier"}</button>
      {err && <span className="small" style={{ color: "var(--tomate)" }}>{err}</span>}
    </>
  );
}

export function PairingBox({ estId, url }: { estId: string; url: string }) {
  const [label, setLabel] = useState("Tablette du comptoir");
  const [code, setCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [here, hereAction, herePending] = useActionState(pairThisDevice, undefined);
  return (
    <div className="comptoir-appairage">
      <label htmlFor="cpt-nom">Nom de la tablette</label>
      <input id="cpt-nom" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} />
      <div className="comptoir-choix">
        <div>
          <h3>Sur une autre tablette</h3>
          <p className="small">Sur la tablette, ouvrez <strong>{url}</strong> puis tapez ce code. Il marche une seule fois, pendant 10 minutes.</p>
          {code
            ? <p className="comptoir-code" data-testid="comptoir-code">{code}</p>
            : <button type="button" className="btn" disabled={pending} data-testid="comptoir-generer"
                onClick={() => start(async () => {
                  const r = await createCounterPairing(estId, label);
                  if (r.ok) { setCode(r.data.code); setErr(null); } else setErr(r.error);
                })}>Afficher un code d’appairage</button>}
          {err && <p className="alert err">{err}</p>}
        </div>
        <form action={hereAction}>
          <h3>Sur cet appareil</h3>
          <p className="small">Vous êtes sur la tablette du comptoir ? Reliez-la directement. Vous serez déconnecté de votre espace gérant sur cet appareil.</p>
          <input type="hidden" name="est" value={estId} />
          <input type="hidden" name="label" value={label} />
          <button className="btn secondaire" disabled={herePending}>Utiliser cet appareil comme comptoir</button>
          <Status state={here} />
        </form>
      </div>
    </div>
  );
}
