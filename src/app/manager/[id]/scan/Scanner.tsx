"use client";
import { Mascotte } from "@/components/Logo";
import { useConfirmer } from "@/components/espace/Confirmer";
import { Ico } from "@/components/espace/Ico";
import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import type { StaffCard } from "@/lib/types";
import "./scanner.css";
import { addStamp, importPaper, lookupCard, redeemReward, type ActionResult } from "../../actions";

/** Actions du comptoir : par défaut celles du membre connecté ; la tablette en mode comptoir fournit les siennes (code employé). */
export type ScannerApi = {
  lookup: (input: { scan?: string; code?: string }) => Promise<ActionResult<StaffCard>>;
  stamp: (cardId: string, key: string, override?: { reason: string }) => Promise<ActionResult<StaffCard>>;
  importPaper: (cardId: string, count: number, key: string) => Promise<ActionResult<StaffCard>>;
  redeem: (rewardId: string, key: string) => Promise<ActionResult<StaffCard>>;
};

type Phase = "scan" | "busy" | "card" | "done";
type Pending = { kind: "stamp" | "redeem" | "papier"; key: string; rewardId?: string; override?: string; count?: number } | null;

const NETWORK_ERROR = "Connexion impossible : rien n’a été enregistré. Vérifiez le réseau puis réessayez.";

export function Scanner({ estId, estName, isOwner, api, kicker = "Comptoir", onActivity }: {
  estId: string; estName: string; isOwner: boolean; api?: ScannerApi; kicker?: string; onActivity?: () => void;
}) {
  const doLookup = api?.lookup ?? ((input: { scan?: string; code?: string }) => lookupCard(estId, input));
  const doStamp = api?.stamp ?? ((cardId: string, key: string, override?: { reason: string }) => addStamp(estId, cardId, key, override));
  const doImport = api?.importPaper ?? ((cardId: string, count: number, key: string) => importPaper(estId, cardId, count, key));
  const doRedeem = api?.redeem ?? ((rewardId: string, key: string) => redeemReward(estId, rewardId, key));
  const lookupRef = useRef(doLookup);
  useEffect(() => { lookupRef.current = doLookup; });
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<Phase>("scan");
  const [camera, setCamera] = useState<"off" | "on" | "denied" | "unsupported">("off");
  const [card, setCard] = useState<StaffCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [pending, setPending] = useState<Pending>(null); // action à rejouer avec la même clé en cas d'échec réseau
  const [cooldownBlocked, setCooldownBlocked] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [papier, setPapier] = useState<{ count: number | null } | null>(null); // reprise d'une carte papier : panneau ouvert
  const [boite, confirmer] = useConfirmer();

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera((c) => (c === "on" ? "off" : c));
  }, []);

  const lookup = useCallback(async (input: { scan?: string; code?: string }) => {
    setPhase("busy"); setError(null); setDone(null); setCooldownBlocked(false); onActivity?.();
    try {
      const r = await lookupRef.current(input);
      if (r.ok) { setCard(r.data); setPhase("card"); stopCamera(); }
      else { setError(r.error); setPhase("scan"); }
    } catch {
      setError(NETWORK_ERROR); setPhase("scan");
    }
  }, [stopCamera, onActivity]);

  const startCamera = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) { setCamera("unsupported"); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setCamera("on");
    } catch {
      setCamera("denied");
    }
  }, []);

  // Caméra déjà autorisée sur cet appareil : elle s'ouvre toute seule, un geste de moins en caisse.
  useEffect(() => {
    let annule = false;
    navigator.permissions?.query({ name: "camera" as PermissionName })
      .then((p) => { if (!annule && p.state === "granted") void startCamera(); })
      .catch(() => {}); // navigateur sans cette information : le bouton reste là
    return () => { annule = true; };
  }, [startCamera]);

  // Boucle de décodage : BarcodeDetector natif si disponible (Android), sinon jsQR (iPhone).
  useEffect(() => {
    if (camera !== "on" || phase !== "scan") return;
    let stopped = false;
    const Detector = (globalThis as unknown as { BarcodeDetector?: new (o: object) => { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    const detector = Detector ? new Detector({ formats: ["qr_code"] }) : null;
    const tick = async () => {
      if (stopped) return;
      const v = videoRef.current, c = canvasRef.current;
      if (v && c && v.readyState >= 2) {
        let value: string | null = null;
        try {
          if (detector) value = (await detector.detect(v))[0]?.rawValue ?? null;
          else {
            const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * 480) || 480;
            c.width = w; c.height = h;
            const ctx = c.getContext("2d", { willReadFrequently: true })!;
            ctx.drawImage(v, 0, 0, w, h);
            value = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null;
          }
        } catch { value = null; }
        if (value) { stopped = true; navigator.vibrate?.(60); void lookup({ scan: value }); return; }
      }
      setTimeout(() => requestAnimationFrame(() => void tick()), 120);
    };
    void tick();
    return () => { stopped = true; };
  }, [camera, phase, lookup]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const runAction = async (p: NonNullable<Pending>) => {
    if (!card) return;
    setPending(p); setPhase("busy"); setError(null); setDone(null); onActivity?.();
    let r: ActionResult<StaffCard>;
    try {
      r = p.kind === "stamp"
        ? await doStamp(card.card_id, p.key, p.override ? { reason: p.override } : undefined)
        : p.kind === "papier"
          ? await doImport(card.card_id, p.count!, p.key)
          : await doRedeem(p.rewardId!, p.key);
    } catch {
      // Échec réseau : on garde la même clé pour que la nouvelle tentative ne crédite jamais deux fois.
      setError(NETWORK_ERROR); setPhase("card"); return;
    }
    if (!r.ok) {
      setPending(null);
      setError(r.error);
      setCooldownBlocked(r.code === "cooldown");
      setPhase("card");
      return;
    }
    setPending(null); setCooldownBlocked(false); setOverrideReason("");
    setCard(r.data); setPapier(null);
    if (p.kind === "papier") {
      setDone(`${p.count} tampon${p.count! > 1 ? "s" : ""} repris${r.data.reward_earned ? `. Cadeau débloqué : ${r.data.reward_label} !` : ` : ${r.data.stamp_balance} / ${r.data.threshold}.`}`);
      setPhase("card"); // l'achat du jour se tamponne juste après
      return;
    }
    if (p.kind === "stamp") {
      setDone(r.data.reward_earned
        ? `Tampon ajouté. Cadeau débloqué : ${r.data.reward_label} !`
        : `Tampon ajouté : ${r.data.stamp_balance} / ${r.data.threshold}.`);
    } else {
      setDone(`Cadeau remis : ${r.data.reward_label}.`);
    }
    setPhase("done");
  };

  const next = () => { setCard(null); setDone(null); setError(null); setPending(null); setManual(""); setPapier(null); setPhase("scan"); void startCamera(); };

  return (
    <div className="scn">
      {boite}
      <div className="scn-tete">
        <p className="kicker">{kicker}</p>
        <h1>{estName}</h1>
      </div>
      <div role="status" aria-live="assertive">
        {error && <p className="alert err" data-testid="scan-error">{error}</p>}
        {done && done.includes("Cadeau débloqué") && <Mascotte pose="fete" size={120} style={{ display: "block", margin: "0 auto -6px" }} />}
        {done && <p className="alert ok" data-testid="scan-done" style={{ fontSize: "1.2rem", padding: "18px 18px" }}>✓ {done}</p>}
      </div>

      {(phase === "scan" || (phase === "busy" && !card)) && (
        <section className="card scn-carte">
          <div className="scn-viseur" data-on={camera === "on"}>
            <video ref={videoRef} playsInline muted style={{ display: camera === "on" ? "block" : "none" }} />
            <span className="scn-coins" aria-hidden="true" />
            {camera !== "on" && (
              <button type="button" className="scn-lancer" onClick={startCamera}><i><Ico n="scanner" size={34} stroke={2} /></i>Scanner la carte du client</button>
            )}
            {camera === "on" && <p>{phase === "busy" ? "Carte lue, un instant…" : "Visez le QR code du client"}</p>}
          </div>
          <canvas ref={canvasRef} hidden />
          {camera === "denied" && <p className="alert info">Caméra refusée ou indisponible. Autorisez-la dans les réglages du navigateur, ou saisissez le code affiché par le client.</p>}
          {camera === "unsupported" && <p className="alert info">Ce navigateur ne permet pas d’utiliser la caméra. Saisissez le code affiché par le client.</p>}
          <form onSubmit={(e) => { e.preventDefault(); void lookup({ code: manual }); }} style={{ marginTop: 14 }}>
            <label htmlFor="manual">Ou code à 6 chiffres affiché par le client</label>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input id="manual" inputMode="numeric" pattern="[0-9 ]*" maxLength={7} value={manual} onChange={(e) => setManual(e.target.value)} autoComplete="off" />
              <button className="btn" disabled={phase === "busy"}>Valider</button>
            </div>
          </form>
        </section>
      )}

      {card && phase !== "scan" && (
        <section className="card" data-testid="staff-card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <div className="small muted">Carte n° <strong style={{ color: "var(--encre)", fontFamily: "ui-monospace, monospace" }}>{card.card_ref}</strong></div>
              <div style={{ fontFamily: "var(--f-titre)", fontSize: "2.2rem", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.1 }} data-testid="staff-progress">
                {card.stamp_balance} / {card.threshold} <span style={{ fontSize: "1rem", fontWeight: 500, color: "var(--gris)", letterSpacing: 0 }}>tampons</span>
              </div>
            </div>
            {card.rewards_available.length > 0 && <span className="tag accent">Cadeau à remettre</span>}
          </div>
          <div style={{ height: 8, borderRadius: 99, background: "var(--sable)", marginTop: 10, overflow: "hidden" }} aria-hidden="true">
            <div style={{ height: "100%", width: `${(card.stamp_balance / card.threshold) * 100}%`, background: "var(--matcha)", borderRadius: 99 }} />
          </div>

          {card.rewards_available.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <p className="alert info" style={{ background: "var(--tomate-pale)", borderColor: "#FFC9B6", color: "var(--encre)" }}><strong>Cadeau disponible :</strong> {card.reward_label}</p>
              {card.rewards_available.map((rw) => (
                <button key={rw.id} className="btn accent large" style={{ marginBottom: 8 }} disabled={phase === "busy"}
                  onClick={async () => {
                    if (await confirmer({ titre: `Remettre : ${rw.label} ?`, texte: "La récompense sera marquée comme utilisée sur la carte du client.", oui: "Oui, je la remets", non: "Pas maintenant" }) === null) return;
                    const p = pending?.kind === "redeem" && pending.rewardId === rw.id ? pending : { kind: "redeem" as const, key: crypto.randomUUID(), rewardId: rw.id };
                    void runAction(p);
                  }}>Remettre le cadeau</button>
              ))}
            </div>
          )}

          {phase !== "done" && (
            card.can_stamp ? (
              <>
                <button className="btn large succes" style={{ marginTop: 12 }} disabled={phase === "busy"}
                  onClick={() => {
                    const p = pending?.kind === "stamp" && !pending.override ? pending : { kind: "stamp" as const, key: crypto.randomUUID() };
                    void runAction(p);
                  }}>
                  {phase === "busy" ? "Enregistrement…" : pending?.kind === "stamp" ? "Réessayer : ajouter 1 tampon" : "Achat confirmé : ajouter 1 tampon"}
                </button>
                {cooldownBlocked && isOwner && (
                  <div style={{ marginTop: 12 }}>
                    <label htmlFor="reason">Dérogation gérant : motif (ex. deux formules achetées)</label>
                    <input id="reason" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} maxLength={300} />
                    <button className="btn danger" style={{ marginTop: 8 }} disabled={overrideReason.trim().length < 3 || phase === "busy"}
                      onClick={() => void runAction({ kind: "stamp", key: crypto.randomUUID(), override: overrideReason.trim() })}>Ajouter quand même (journalisé)</button>
                  </div>
                )}
                {cooldownBlocked && !isOwner && <p className="small muted">Seul le gérant peut ajouter un second tampon aussi vite.</p>}
              </>
            ) : (
              <p className="alert info">Programme inactif ou essai terminé : plus de nouveaux tampons. Les cadeaux déjà gagnés restent utilisables.</p>
            )
          )}
          {phase !== "done" && card.can_import_paper && (papier ? (
            <ReprisePapier card={card} count={papier.count} busy={phase === "busy"} retry={pending?.kind === "papier" && pending.count === papier.count}
              onCount={(count) => setPapier({ count })} onClose={() => setPapier(null)}
              onConfirm={(count) => void runAction(pending?.kind === "papier" && pending.count === count ? pending : { kind: "papier", key: crypto.randomUUID(), count })} />
          ) : (
            <button type="button" className="btn large secondaire" style={{ marginTop: 12 }} disabled={phase === "busy"} onClick={() => setPapier({ count: null })}>Reprendre sa carte papier</button>
          ))}
          <button className={`btn large${phase === "done" ? "" : " secondaire"}`} style={{ marginTop: 12 }} onClick={next}>Client suivant</button>
        </section>
      )}
    </div>
  );
}

/** Choix du nombre de tampons à reprendre d'une carte papier (de 1 au seuil moins 1). */
function ReprisePapier({ card, count, busy, retry, onCount, onClose, onConfirm }: {
  card: StaffCard; count: number | null; busy: boolean; retry: boolean; onCount: (n: number) => void; onClose: () => void; onConfirm: (n: number) => void;
}) {
  const total = card.stamp_balance + (count ?? 0);
  return (
    <div className="scn-papier" data-testid="reprise-papier">
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
        <strong id="papier-titre">Combien de tampons sur sa carte papier ?</strong>
        <button type="button" className="btn secondaire compact" disabled={busy} onClick={onClose}>Fermer</button>
      </div>
      <div className="scn-papier-choix" role="group" aria-labelledby="papier-titre">
        {Array.from({ length: card.threshold - 1 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" aria-pressed={n === count} disabled={busy} onClick={() => onCount(n)}>{n}</button>
        ))}
      </div>
      {count === null
        ? <p className="small muted">Carte papier déjà pleine ? Remettez le cadeau directement, sans rien reprendre ici.</p>
        : (
          <>
            <p className="small">{total >= card.threshold
              ? <>Le cadeau sera débloqué, et la carte repartira à <strong>{total - card.threshold} / {card.threshold}</strong>.</>
              : <>Sa carte passera à <strong>{total} / {card.threshold}</strong>.</>} Gardez ou barrez la carte papier : la reprise se fait une seule fois.</p>
            <button type="button" className="btn large" disabled={busy} onClick={() => onConfirm(count)}>
              {busy ? "Enregistrement…" : `${retry ? "Réessayer : reprendre" : "Reprendre"} ${count} tampon${count > 1 ? "s" : ""}`}
            </button>
          </>
        )}
    </div>
  );
}
