"use client";
import { useState } from "react";

/** Sauvegarde de la carte : code de récupération + lien privé (secret dans le fragment #). */
export function SaveCard({ recoveryCode, accessSecret }: { recoveryCode?: string; accessSecret: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const link = () => `${window.location.origin}/carte#k=${accessSecret}`;

  const copy = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); } catch { setCopied(null); }
  };

  return (
    <div className="card" style={{ color: "var(--texte)", background: "var(--sable)", boxShadow: "none" }}>
      <h2>Ne perdez pas votre carte</h2>
      <p className="small">
        Votre carte est enregistrée dans ce navigateur. Si vous effacez vos données, changez de téléphone ou de navigateur,
        vous perdrez l’accès <strong>sauf si vous gardez l’un des deux éléments ci-dessous</strong>.
      </p>
      {recoveryCode && (
        <>
          <p className="small"><strong>Code de récupération</strong> (à noter ou à photographier, à garder pour vous) :</p>
          <p className="code" data-testid="recovery-code" style={{ background: "#fff", border: "2px dashed var(--bord-fort)", borderRadius: 14, padding: "12px 14px", textAlign: "center" }}>{recoveryCode}</p>
          <button type="button" className="btn secondaire" onClick={() => copy(recoveryCode, "code")}>Copier le code</button>
        </>
      )}
      <p className="small" style={{ marginTop: 12 }}><strong>Lien privé</strong> : ouvre directement votre carte. Ne le partagez pas.</p>
      <div className="row">
        <button type="button" className="btn secondaire" onClick={() => copy(link(), "lien")}>Copier mon lien privé</button>
      </div>
      <div role="status" aria-live="polite">{copied && <p className="alert ok">{copied === "code" ? "Code copié." : "Lien copié."}</p>}</div>
    </div>
  );
}
