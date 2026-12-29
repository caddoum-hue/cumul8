"use client";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Scanner, type ScannerApi } from "@/app/manager/[id]/scan/Scanner";
import { checkPin, counterImportPaper, counterLookup, counterRedeem, counterStamp, forgetCounter, pairCounter } from "./actions";

const VEILLE_MS = 2 * 60_000; // sans activité, la tablette redemande le code

export function PairForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState(pairCounter, undefined);
  return (
    <section className="card" data-testid="comptoir-appairage">
      <p className="kicker" style={{ margin: 0 }}>Cumul8 · Comptoir</p>
      <h1 style={{ fontSize: "1.6rem" }}>Relier cette tablette</h1>
      {notice && <p className="alert info">{notice}</p>}
      <p className="muted">Dans votre espace gérant, ouvrez « Mode comptoir » et affichez un code d’appairage, puis tapez-le ici.</p>
      <form action={action}>
        <label htmlFor="pair-code">Code d’appairage</label>
        <input id="pair-code" name="code" placeholder="ABCD-2345" autoComplete="off" autoCapitalize="characters" maxLength={9} required
          style={{ fontFamily: "ui-monospace, monospace", fontSize: "1.4rem", letterSpacing: ".1em" }} />
        <button className="btn large" style={{ marginTop: 12 }} disabled={pending}>{pending ? "Vérification…" : "Relier la tablette"}</button>
        <div role="status" aria-live="polite">{state?.error && <p className="alert err">{state.error}</p>}</div>
      </form>
    </section>
  );
}

function PinPad({ onDone, busy, error }: { onDone: (pin: string) => void; busy: boolean; error: string | null }) {
  const [pin, setPin] = useState("");
  const press = (d: string) => {
    if (busy) return;
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) { onDone(next); setPin(""); }
  };
  return (
    <div data-testid="comptoir-pin">
      <div className="pin-points" aria-label={`${pin.length} chiffres sur 4`}>
        {[0, 1, 2, 3].map((i) => <span key={i} className={i < pin.length ? "plein" : ""} />)}
      </div>
      <div role="status" aria-live="assertive">{error && <p className="alert err" data-testid="comptoir-pin-erreur">{error}</p>}</div>
      <div className="pave">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} type="button" onClick={() => press(d)} aria-label={d}>{d}</button>)}
        <button type="button" onClick={() => setPin("")} aria-label="Effacer" style={{ fontSize: "1rem" }}>Effacer</button>
        <button type="button" onClick={() => press("0")} aria-label="0">0</button>
        <button type="button" onClick={() => setPin(pin.slice(0, -1))} aria-label="Retour" style={{ fontSize: "1.2rem" }}>⌫</button>
      </div>
    </div>
  );
}

export function Tablette({ estId, estName, deviceLabel, staffCount }: { estId: string; estName: string; deviceLabel: string; staffCount: number }) {
  const [staff, setStaff] = useState<{ pin: string; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revoked, setRevoked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lock = useCallback(() => { setStaff(null); setError(null); }, []);
  const activity = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(lock, VEILLE_MS);
  }, [lock]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const api = useMemo<ScannerApi | null>(() => {
    if (!staff) return null;
    const watch = <T,>(r: T) => {
      const res = r as { ok: boolean; code?: string };
      if (!res.ok && res.code === "counter_device_revoked") setRevoked(true);
      if (!res.ok && (res.code === "counter_pin_invalid" || res.code === "counter_locked")) lock();
      return r;
    };
    return {
      lookup: async (input) => watch(await counterLookup(staff.pin, input)),
      stamp: async (cardId, key) => watch(await counterStamp(staff.pin, cardId, key)),
      importPaper: async (cardId, count, key) => watch(await counterImportPaper(staff.pin, cardId, count, key)),
      redeem: async (rewardId, key) => watch(await counterRedeem(staff.pin, rewardId, key)),
    };
  }, [staff, lock]);

  if (revoked) return <PairForm notice="Cette tablette n’est plus reliée au commerce. Demandez un nouveau code d’appairage au gérant." />;

  if (!staff || !api) {
    return (
      <section className="card" style={{ textAlign: "center" }}>
        <div className="tablette-tete" style={{ justifyContent: "center" }}>
          <div>
            <p className="kicker" style={{ margin: 0 }}>{deviceLabel}</p>
            <h1 style={{ fontSize: "1.6rem", margin: 0 }}>{estName}</h1>
          </div>
        </div>
        {staffCount === 0
          ? <p className="alert info">Aucun code employé pour l’instant. Le gérant les crée dans son espace, rubrique « Mode comptoir ».</p>
          : <p className="muted">Tapez votre code employé (4 chiffres).</p>}
        <PinPad busy={busy} error={error} onDone={async (pin) => {
          setBusy(true); setError(null);
          try {
            const r = await checkPin(pin);
            if (r.ok) { setStaff({ pin, label: r.data.staff_label }); activity(); }
            else if (r.code === "counter_device_revoked") setRevoked(true);
            else setError(r.error);
          } catch {
            setError("Connexion impossible. Vérifiez le réseau puis réessayez.");
          } finally { setBusy(false); }
        }} />
        <form action={forgetCounter} style={{ marginTop: 24 }}>
          <button className="btn secondaire compact" onClick={(e) => { if (!window.confirm("Délier cette tablette ? Il faudra un nouveau code d’appairage.")) e.preventDefault(); }}>Délier cette tablette</button>
        </form>
      </section>
    );
  }

  return (
    <div data-testid="comptoir-actif">
      <div className="tablette-tete">
        <span className="tag">Employé : <strong data-testid="comptoir-employe">{staff.label}</strong></span>
        <button type="button" className="btn secondaire compact" onClick={lock}>Changer d’employé</button>
      </div>
      <Scanner key={staff.label} estId={estId} estName={estName} isOwner={false} api={api} kicker={`Comptoir · ${staff.label}`} onActivity={activity} />
    </div>
  );
}
