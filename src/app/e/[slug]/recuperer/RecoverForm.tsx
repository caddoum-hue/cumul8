"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recoverCard } from "../actions";
import { SaveCard } from "@/components/SaveCard";

export function RecoverForm({ slug }: { slug: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ recovery_code: string; access_secret: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (done) {
    return (
      <>
        <p className="alert ok">Carte récupérée. Voici votre <strong>nouveau</strong> code : l’ancien ne fonctionne plus.</p>
        <SaveCard recoveryCode={done.recovery_code} accessSecret={done.access_secret} />
        <button className="btn large" onClick={() => router.push(`/e/${slug}/carte`)}>Voir ma carte</button>
      </>
    );
  }
  return (
    <form className="card" onSubmit={(ev) => {
      ev.preventDefault();
      start(async () => {
        setError(null);
        try {
          const r = await recoverCard(slug, code);
          if (r.ok) setDone(r.data); else setError(r.error);
        } catch { setError("Connexion impossible. Réessayez."); }
      });
    }}>
      <label htmlFor="code">Code de récupération</label>
      <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters"
        placeholder="XXXX-XXXX-XXXX-XXXX" required />
      <div role="status" aria-live="polite">{error && <p className="alert err">{error}</p>}</div>
      <button className="btn large" style={{ marginTop: 12 }} disabled={pending}>{pending ? "Vérification…" : "Récupérer"}</button>
    </form>
  );
}
