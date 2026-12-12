"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { mfaEnroll, mfaVerify } from "./actions";

export function MfaGate({ hasFactor }: { hasFactor: boolean }) {
  const [enroll, setEnroll] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="card" style={{ maxWidth: 480 }}>
      <h2>Vérification en deux étapes</h2>
      {!hasFactor && !enroll && (
        <>
          <p>L’accès Admin exige une application d’authentification (Google Authenticator, 1Password, etc.).</p>
          <button className="btn" onClick={async () => {
            const r = await mfaEnroll();
            if (r.ok) setEnroll(r); else setError(r.error);
          }}>Configurer</button>
        </>
      )}
      {enroll && (
        <>
          <p>Scannez ce QR code avec votre application, ou saisissez la clé :</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enroll.qr} alt="QR code de configuration" width={200} height={200} />
          <p className="code small" style={{ wordBreak: "break-all" }}>{enroll.secret}</p>
        </>
      )}
      {(hasFactor || enroll) && (
        <form onSubmit={async (e) => {
          e.preventDefault(); setError(null);
          const r = await mfaVerify(enroll?.factorId ?? null, code.trim());
          if (r.ok) router.refresh(); else setError(r.error);
        }}>
          <label htmlFor="otp">Code à 6 chiffres</label>
          <input id="otp" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} />
          <button className="btn" style={{ marginTop: 10 }}>Valider</button>
        </form>
      )}
      {error && <p className="alert err" role="alert">{error}</p>}
    </div>
  );
}
