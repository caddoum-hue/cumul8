"use client";
import { useActionState, useState } from "react";
import { sendPromo, updateMessageSettings } from "../actions";

type State = { error?: string; ok?: string } | undefined;

function Status({ state }: { state: State }) {
  return (
    <div role="status" aria-live="polite">
      {state?.error && <p className="alert err">{state.error}</p>}
      {state?.ok && <p className="alert ok">{state.ok}</p>}
    </div>
  );
}

/** Aperçu de la notification telle qu'elle s'affiche sur l'écran verrouillé. */
export function NotifPreview({ name, text }: { name: string; text: string }) {
  return (
    <div className="notif-apercu" aria-label="Aperçu de la notification">
      <div className="notif-icone" aria-hidden>{name.slice(0, 1).toUpperCase()}</div>
      <div style={{ minWidth: 0 }}>
        <div className="notif-tete"><strong>{name}</strong><span>maintenant</span></div>
        <div className="notif-texte">{text || "Votre message apparaîtra ici."}</div>
      </div>
    </div>
  );
}

export function PromoForm({ estId, name, disabled, hint }: { estId: string; name: string; disabled: boolean; hint?: string }) {
  const [state, action, pending] = useActionState(sendPromo, undefined);
  const [text, setText] = useState("");
  const [confirming, setConfirming] = useState(false);
  return (
    <form action={(f) => { setConfirming(false); action(f); }}>
      <input type="hidden" name="est" value={estId} />
      <label htmlFor="promo">Votre message</label>
      <textarea id="promo" name="body" rows={3} maxLength={140} required value={text}
        placeholder="Ex. : Aujourd’hui seulement, le 2e café à moitié prix !"
        onChange={(e) => { setText(e.target.value); setConfirming(false); }} />
      <p className="small muted" style={{ margin: "4px 0 0", textAlign: "right" }}>{text.length} / 140</p>
      <NotifPreview name={name} text={text.trim()} />
      <Status state={state} />
      {hint && <p className="small muted">{hint}</p>}
      {confirming ? (
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" disabled={pending}>{pending ? "Envoi…" : "Oui, envoyer maintenant"}</button>
          <button type="button" className="btn secondaire" onClick={() => setConfirming(false)}>Annuler</button>
        </div>
      ) : (
        <button type="button" className="btn" style={{ marginTop: 12 }} disabled={disabled || pending || text.trim().length < 3}
          onClick={() => setConfirming(true)}>Envoyer à mes clients</button>
      )}
    </form>
  );
}

type Settings = { gift_enabled: boolean; gift_days: number; gift_text: string; winback_enabled: boolean; winback_days: number; winback_text: string };

export function AutoSettingsForm({ estId, name, reward, s }: { estId: string; name: string; reward: string; s: Settings }) {
  const [state, action, pending] = useActionState(updateMessageSettings, undefined);
  const [gift, setGift] = useState(s.gift_text);
  const [winback, setWinback] = useState(s.winback_text);
  const fill = (t: string) => t.replaceAll("{cadeau}", reward).replaceAll("{reste}", "3");
  return (
    <form action={action}>
      <input type="hidden" name="est" value={estId} />
      <fieldset className="auto-bloc">
        <legend>Rappel du cadeau à récupérer</legend>
        <label className="case"><input type="checkbox" name="gift_enabled" defaultChecked={s.gift_enabled} /> Activé</label>
        <label htmlFor="gift_days">Envoyé si le cadeau n’est pas récupéré après (jours)</label>
        <input id="gift_days" name="gift_days" type="number" min={2} max={60} defaultValue={s.gift_days} required style={{ maxWidth: 120 }} />
        <label htmlFor="gift_text">Texte</label>
        <textarea id="gift_text" name="gift_text" rows={2} maxLength={140} required value={gift} onChange={(e) => setGift(e.target.value)} />
        <p className="small muted" style={{ margin: "4px 0 0" }}>{"{cadeau}"} sera remplacé par votre cadeau. Un seul rappel par cadeau.</p>
        <NotifPreview name={name} text={fill(gift)} />
      </fieldset>
      <fieldset className="auto-bloc">
        <legend>Relance des clients absents</legend>
        <label className="case"><input type="checkbox" name="winback_enabled" defaultChecked={s.winback_enabled} /> Activée</label>
        <label htmlFor="winback_days">Envoyée après combien de jours sans passage</label>
        <input id="winback_days" name="winback_days" type="number" min={14} max={180} defaultValue={s.winback_days} required style={{ maxWidth: 120 }} />
        <label htmlFor="winback_text">Texte</label>
        <textarea id="winback_text" name="winback_text" rows={3} maxLength={140} required value={winback} onChange={(e) => setWinback(e.target.value)} />
        <p className="small muted" style={{ margin: "4px 0 0" }}>{"{reste}"} sera remplacé par le nombre de tampons manquants. Une seule relance par absence.</p>
        <NotifPreview name={name} text={fill(winback)} />
      </fieldset>
      <Status state={state} />
      <button className="btn secondaire" disabled={pending} style={{ marginTop: 12 }}>{pending ? "Patientez…" : "Enregistrer les messages automatiques"}</button>
    </form>
  );
}
