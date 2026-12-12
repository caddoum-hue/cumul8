"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { acceptInvitation } from "@/app/manager/actions";

const KEY = "c8_invitation";

/** Le jeton est dans le fragment (#t=...) : il n'est jamais envoyé dans une URL au serveur. */
export function AcceptInvitation({ loggedIn, email }: { loggedIn: boolean; email: string | null }) {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const [ready, setReady] = useState(false);
  useEffect(() => {
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get("t");
    if (fromHash) { sessionStorage.setItem(KEY, fromHash); history.replaceState(null, "", "/invitation"); }
    const t = fromHash ?? sessionStorage.getItem(KEY);
    void Promise.resolve().then(() => { setToken(t); setReady(true); });
  }, []);

  if (!ready) return <p role="status">Chargement…</p>;

  if (!token) return <p className="alert err">Lien d’invitation incomplet. Demandez un nouveau lien à votre gérant.</p>;
  if (!loggedIn) {
    return (
      <div className="card">
        <p>Pour rejoindre l’équipe, connectez-vous ou créez un compte <strong>avec l’adresse email qui a reçu l’invitation</strong>, puis revenez sur cette page.</p>
        <div className="row">
          <Link className="btn" href="/connexion?suite=/invitation">Se connecter</Link>
          <Link className="btn secondaire" href="/inscription">Créer un compte</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="card">
      <p>Connecté en tant que <strong>{email}</strong>.</p>
      <button className="btn large" disabled={busy} onClick={async () => {
        setBusy(true); setError(null);
        try {
          const r = await acceptInvitation(token);
          if (r.ok) { sessionStorage.removeItem(KEY); router.replace(`/manager/${r.data}/scan`); }
          else setError(r.error);
        } catch { setError("Connexion impossible. Réessayez."); }
        setBusy(false);
      }}>Rejoindre l’équipe</button>
      {error && <p className="alert err" role="alert">{error}</p>}
    </div>
  );
}
