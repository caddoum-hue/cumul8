"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CardState, CardView } from "@/lib/types";
import { issueShortCode, pollCard } from "../actions";
import { SaveCard } from "@/components/SaveCard";
import { Logo } from "@/components/Logo";

const QR_MAX_AGE_MS = 10 * 60 * 1000;

export function CardScreen({ slug, initial, qr, accessSecret }: { slug: string; initial: CardView; qr: string; accessSecret: string }) {
  const e = initial.establishment;
  const [card, setCard] = useState<CardState>(initial);
  const [flash, setFlash] = useState<string | null>(null);
  const [shortCode, setShortCode] = useState<{ code: string; until: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSave, setShowSave] = useState(false);
  const loadedAt = useRef(0);
  const router = useRouter();

  const refresh = useCallback(async () => {
    try {
      const r = await pollCard(slug);
      if (!r.ok) return;
      setCard((prev) => {
        const gained = r.data.stamp_balance !== prev.stamp_balance || r.data.rewards_available.length !== prev.rewards_available.length;
        if (gained) {
          setShortCode(null); // le code manuel a servi
          if (r.data.rewards_available.length > prev.rewards_available.length) setFlash("🎁 Cadeau débloqué !");
          else if (r.data.rewards_available.length < prev.rewards_available.length) setFlash("Cadeau utilisé. Bonne dégustation !");
          else setFlash("Tampon ajouté !");
        }
        return r.data;
      });
    } catch { /* hors ligne : on réessaie au prochain cycle */ }
  }, [slug]);

  useEffect(() => {
    loadedAt.current = Date.now();
    const id = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 4000);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      // QR renouvelé si la page est restée ouverte longtemps.
      if (Date.now() - loadedAt.current > QR_MAX_AGE_MS) { loadedAt.current = Date.now(); router.refresh(); }
      else void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh, router]);

  // Le code manuel disparaît à son expiration.
  useEffect(() => { if (shortCode) { const t = setTimeout(() => setShortCode(null), shortCode.until * 1000); return () => clearTimeout(t); } }, [shortCode]);
  useEffect(() => { if (flash) { const t = setTimeout(() => setFlash(null), 5000); return () => clearTimeout(t); } }, [flash]);

  const askCode = async () => {
    setError(null);
    try {
      const r = await issueShortCode(slug);
      if (r.ok) setShortCode({ code: r.data.code, until: r.data.expires_in_seconds });
      else setError(r.error);
    } catch { setError("Connexion impossible. Réessayez."); }
  };

  const remaining = card.threshold - card.stamp_balance;
  return (
    <main className="wrap" style={{ maxWidth: 480 }}>
      <section className="card" style={{ borderTop: `8px solid ${e.brand_color}` }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h1 style={{ margin: 0, color: e.brand_color }}>{e.name}</h1>
          <span className="tag">N° {card.card_ref}</span>
        </div>
        <div role="status" aria-live="polite">{flash && <p className="alert ok" data-testid="flash">{flash}</p>}</div>

        {card.rewards_available.length > 0 && (
          <div className="alert ok" data-testid="rewards">
            🎁 {card.rewards_available.length === 1 ? "1 cadeau disponible" : `${card.rewards_available.length} cadeaux disponibles`} : {card.reward_label}.
            <br /><span className="small">Montrez cette carte au comptoir pour l’utiliser.</span>
          </div>
        )}

        <p style={{ fontSize: "1.15rem", margin: "8px 0 0" }} data-testid="progress">
          <strong>{card.stamp_balance} / {card.threshold}</strong> tampons
        </p>
        <div className="stamps" style={{ color: e.brand_color }} aria-hidden="true">
          {Array.from({ length: card.threshold }, (_, i) => (
            <div key={i} className={`stamp ${i < card.stamp_balance ? "on" : ""}`}><span>{i < card.stamp_balance ? "✓" : i + 1}</span></div>
          ))}
        </div>
        <p className="small">
          Encore <strong>{remaining}</strong> tampon{remaining > 1 ? "s" : ""} pour obtenir <strong>{card.reward_label}</strong>.
          <br /><span className="muted">Un tampon par {card.eligible_purchase}.</span>
        </p>

        <div className="qr" aria-label="QR code à présenter au comptoir" dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="small muted" style={{ textAlign: "center" }}>Présentez ce QR code au comptoir à chaque achat.</p>

        {shortCode ? (
          <p className="alert info" style={{ textAlign: "center" }}>
            Code à donner au vendeur : <span className="code" data-testid="short-code">{shortCode.code}</span>
            <br /><span className="small">Valable 3 minutes.</span>
          </p>
        ) : (
          <button className="btn secondaire" style={{ width: "100%" }} onClick={askCode}>Le scan ne marche pas ? Afficher un code</button>
        )}
        <div role="status" aria-live="polite">{error && <p className="alert err">{error}</p>}</div>
        {card.conditions && <p className="small muted">Conditions : {card.conditions}</p>}
      </section>

      <section className="card">
        <h2>Retrouver ma carte la prochaine fois</h2>
        <ul className="small">
          <li><strong>iPhone (Safari)</strong> : bouton Partager, puis « Sur l’écran d’accueil ».</li>
          <li><strong>Android (Chrome)</strong> : menu ⋮, puis « Ajouter à l’écran d’accueil ».</li>
          <li>Ou rescannez le QR code du comptoir avec ce même téléphone.</li>
        </ul>
        {showSave ? <SaveCard accessSecret={accessSecret} /> : (
          <button className="btn secondaire" onClick={() => setShowSave(true)}>Sauvegarder mon lien privé</button>
        )}
      </section>
      <p className="small muted" style={{ textAlign: "center" }}>Propulsé par <Logo /> · aucune donnée personnelle sur cette carte</p>
    </main>
  );
}
