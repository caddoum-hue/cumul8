"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { CardState, CardView } from "@/lib/types";
import { issueShortCode, pollCard } from "../actions";
import { SaveCard } from "@/components/SaveCard";
import { Logo, Mascotte } from "@/components/Logo";
import { brandVars } from "@/lib/couleur";
import { Pass } from "@/components/Pass";
import { resolveDesign } from "@/lib/carte/design";
import { ProfileForm } from "./ProfileForm";
import type { CardProfile } from "../actions";

const QR_MAX_AGE_MS = 10 * 60 * 1000;

// `wallet` : boutons « Ajouter à Apple Wallet / Google Wallet », affichés juste sous la carte pour être vus sans défiler.
// `profile` : undefined = fonction indisponible (base pas encore à jour), null = rien d'enregistré.
export function CardScreen({ slug, initial, qr, accessSecret, wallet, profile }: {
  slug: string; initial: CardView; qr: string; accessSecret: string; wallet?: ReactNode; profile?: CardProfile | null;
}) {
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
    <div className="ecran-client" style={brandVars(e.brand_color)}>
    <main className="wrap" style={{ maxWidth: 440, paddingTop: 20 }}>
      <div role="status" aria-live="polite">{flash && <p className="alert ok" data-testid="flash" style={{ textAlign: "center" }}>{flash}</p>}</div>
      {card.rewards_available.length > 0 && (
        <div className="alert ok" data-testid="rewards" style={{ fontSize: "1.05rem", textAlign: "center" }}>
          <Mascotte pose="fete" size={110} style={{ display: "block", margin: "0 auto 4px" }} />
          🎁 {card.rewards_available.length === 1 ? "1 cadeau disponible" : `${card.rewards_available.length} cadeaux disponibles`} : {card.reward_label}.
          <br /><span className="small" style={{ fontWeight: 500 }}>Montrez cette carte au comptoir pour l’utiliser.</span>
        </div>
      )}

      <Pass name={e.name} nameAs="h1" design={resolveDesign(e)} sector={e.sector} color={e.brand_color} count={card.stamp_balance} threshold={card.threshold}
        reward={card.reward_label} cardRef={card.card_ref} progressTestId="progress">
        <div className="p-qr" aria-label="QR code à présenter au comptoir">
          <div dangerouslySetInnerHTML={{ __html: qr }} />
        </div>
      </Pass>

      {wallet}

      {card.stamp_balance === 0 && card.rewards_available.length === 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", marginTop: 14 }}>
          <Mascotte pose="dodo" size={84} />
          <p className="small" style={{ margin: 0, fontWeight: 550, maxWidth: 220 }}>Votre carte attend son premier tampon. Montrez-la à votre prochain achat !</p>
        </div>
      )}
      <p style={{ textAlign: "center", margin: "18px 0 4px" }}>
        Encore <strong>{remaining}</strong> tampon{remaining > 1 ? "s" : ""} pour obtenir <strong>{card.reward_label}</strong>.
      </p>
      <p className="small muted" style={{ textAlign: "center", margin: "0 0 14px" }}>Un tampon par {card.eligible_purchase}. Présentez ce QR code au comptoir à chaque achat.</p>

      {shortCode ? (
        <p className="alert info" style={{ textAlign: "center" }}>
          Code à donner au vendeur : <span className="code" data-testid="short-code">{shortCode.code}</span>
          <br /><span className="small">Valable 3 minutes.</span>
        </p>
      ) : (
        <button className="btn secondaire" style={{ width: "100%" }} onClick={askCode}>Le scan ne marche pas ? Afficher un code</button>
      )}
      <div role="status" aria-live="polite">{error && <p className="alert err">{error}</p>}</div>
      {card.conditions && <p className="small muted" style={{ margin: "12px 0 0", textAlign: "center" }}>Conditions : {card.conditions}</p>}

      {/* Avis Google : proposé après un premier passage, jamais récompensé ni conditionné. */}
      {e.review_url && (card.stamp_balance > 0 || card.rewards_available.length > 0 || card.rewards_redeemed_count > 0 || card.last_stamp_at) && (
        <a className="btn secondaire avis-google" href={e.review_url} target="_blank" rel="noopener noreferrer" data-testid="avis-google">
          Laisser un avis Google à {e.name}
        </a>
      )}

      {profile !== undefined && <ProfileForm slug={slug} name={e.name} initial={profile} />}

      <section className="card">
        <h2>Retrouver ma carte la prochaine fois</h2>
        <ul className="liste-ok small">
          <li><strong>iPhone (Safari)</strong> : bouton Partager, puis « Sur l’écran d’accueil ».</li>
          <li><strong>Android (Chrome)</strong> : menu ⋮, puis « Ajouter à l’écran d’accueil ».</li>
          <li>Ou rescannez le QR code du comptoir avec ce même téléphone.</li>
        </ul>
        {showSave ? <SaveCard accessSecret={accessSecret} /> : (
          <button className="btn secondaire" style={{ width: "100%" }} onClick={() => setShowSave(true)}>Sauvegarder mon lien privé</button>
        )}
      </section>
      <div className="propulse"><span className="row" style={{ gap: 6 }}>Propulsé par <Logo size="sm" /></span><span>Téléphone et email toujours facultatifs</span></div>
    </main>
    </div>
  );
}
