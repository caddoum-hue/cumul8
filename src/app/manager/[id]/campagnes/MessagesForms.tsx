"use client";
import { useActionState, useState } from "react";
import { cancelScheduled, sendPromo, setLocation, setReviewUrl, updateMessageSettings } from "../../actions";
import { GROUPS } from "../groupes";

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

export function PromoForm({ estId, name, groups, disabled, hint, initial = "all" }: {
  estId: string; name: string; groups: Record<string, number>; disabled: boolean; hint?: string; initial?: string;
}) {
  const [state, action, pending] = useActionState(sendPromo, undefined);
  const [text, setText] = useState("");
  const [audience, setAudience] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState("");
  const count = groups[audience] ?? 0;
  // Bornes du calendrier (demain → +30 j, heure de Paris), calculées une fois à l'ouverture.
  const [bounds] = useState(() => {
    const paris = (offset: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + offset * 86_400_000));
    return { min: paris(1), max: paris(30) };
  });
  const later = when === "later";
  const dateLabel = date ? new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "";
  return (
    <form action={(f) => { setConfirming(false); action(f); }}>
      <input type="hidden" name="est" value={estId} />
      <fieldset className="groupes" disabled={disabled}>
        <legend>À qui ?</legend>
        <div className="groupes-choix">
          {GROUPS.map((g) => (
            <label key={g.key} className={`groupe${audience === g.key ? " actif" : ""}`} title={g.help}>
              <input type="radio" name="audience" value={g.key} checked={audience === g.key}
                onChange={() => { setAudience(g.key); setConfirming(false); }} />
              <span className="groupe-nom">{g.label}</span>
              <span className="groupe-nb" data-testid={`groupe-${g.key}`}>{groups[g.key] ?? 0}</span>
            </label>
          ))}
        </div>
        <p className="small muted" style={{ margin: "6px 0 0" }}>{GROUPS.find((g) => g.key === audience)?.help}.</p>
      </fieldset>
      <fieldset className="groupes" disabled={disabled}>
        <legend>Quand ?</legend>
        <div className="groupes-choix">
          <label className={`groupe${!later ? " actif" : ""}`}>
            <input type="radio" name="when" checked={!later} onChange={() => { setWhen("now"); setConfirming(false); }} />
            <span className="groupe-nom">Maintenant</span>
          </label>
          <label className={`groupe${later ? " actif" : ""}`}>
            <input type="radio" name="when" checked={later} onChange={() => { setWhen("later"); setConfirming(false); }} />
            <span className="groupe-nom">Un autre jour</span>
          </label>
        </div>
        {later && (
          <>
            <label htmlFor="promo_date">Jour d’envoi (le matin, vers 10 h)</label>
            <input id="promo_date" type="date" name="date" min={bounds.min} max={bounds.max} value={date} required
              onChange={(e) => { setDate(e.target.value); setConfirming(false); }} style={{ maxWidth: 220 }} />
            <p className="small muted" style={{ margin: "4px 0 0" }}>Le groupe est calculé le jour de l’envoi.</p>
          </>
        )}
      </fieldset>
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
          <button className="btn" disabled={pending}>{pending ? "Envoi…" : later ? `Oui, programmer pour ${dateLabel}` : `Oui, envoyer à ${count} client${count > 1 ? "s" : ""}`}</button>
          <button type="button" className="btn secondaire" onClick={() => setConfirming(false)}>Annuler</button>
        </div>
      ) : (
        <button type="button" className="btn" style={{ marginTop: 12 }}
          disabled={disabled || pending || text.trim().length < 3 || (later ? !date : count === 0)}
          onClick={() => setConfirming(true)}>{later ? "Programmer ce message" : `Envoyer à ${count} client${count > 1 ? "s" : ""}`}</button>
      )}
    </form>
  );
}

export type Settings = {
  gift_enabled: boolean; gift_days: number; gift_text: string;
  winback_enabled: boolean; winback_days: number; winback_text: string;
  welcome_enabled: boolean; welcome_text: string;
  almost_enabled: boolean; almost_text: string;
  birthday_enabled: boolean; birthday_text: string; birthday_gift: string;
};

function AutoBlock({ title, name, enabledName, enabled, textName, text, onText, help, preview, children }: {
  title: string; name: string; enabledName: string; enabled: boolean; textName: string; text: string;
  onText: (v: string) => void; help: string; preview: string; children?: React.ReactNode;
}) {
  return (
    <fieldset className="auto-bloc g-auto">
      <legend className="visually-hidden">{title}</legend>
      <div className="g-auto-tete"><b>{title}</b><label className="g-inter"><input type="checkbox" role="switch" name={enabledName} defaultChecked={enabled} aria-label={`${title} : activé`} /><span aria-hidden="true" /></label></div>
      <NotifPreview name={name} text={preview} />
      <details className="g-details" onInvalidCapture={(e) => { e.currentTarget.open = true; }}><summary>Modifier le message</summary>
      {children}
      <label htmlFor={textName}>Texte</label>
      <textarea id={textName} name={textName} rows={2} maxLength={140} required value={text} onChange={(e) => onText(e.target.value)} />
      <p className="small muted" style={{ margin: "4px 0 0" }}>{help}</p>
      </details>
    </fieldset>
  );
}

export function AutoSettingsForm({ estId, name, reward, threshold, s, birthdaysKnown }: {
  estId: string; name: string; reward: string; threshold: number; s: Settings; birthdaysKnown: number;
}) {
  const [state, action, pending] = useActionState(updateMessageSettings, undefined);
  const [gift, setGift] = useState(s.gift_text);
  const [winback, setWinback] = useState(s.winback_text);
  const [welcome, setWelcome] = useState(s.welcome_text);
  const [almost, setAlmost] = useState(s.almost_text);
  const [birthday, setBirthday] = useState(s.birthday_text);
  const [bGift, setBGift] = useState(s.birthday_gift);
  const fill = (t: string, reste = 3) => t
    .replaceAll("{cadeau_anniv}", bGift).replaceAll("{cadeau}", reward).replaceAll("{reste}", String(reste))
    .replaceAll("{commerce}", name).replaceAll("{seuil}", String(threshold)).replaceAll("{prenom}", "Léa")
    .replace(/\s+([,.])/g, "$1").replace(/\s+/g, " ").trim();
  return (
    <form action={action}>
      <input type="hidden" name="est" value={estId} />
      <AutoBlock title="Bienvenue" name={name} enabledName="welcome_enabled" enabled={s.welcome_enabled}
        textName="welcome_text" text={welcome} onText={setWelcome} preview={fill(welcome)}
        help="Envoyé le matin qui suit l’ajout de la carte au Wallet, une seule fois. {commerce}, {cadeau} et {seuil} sont remplacés automatiquement." />
      <AutoBlock title="Plus qu’un tampon" name={name} enabledName="almost_enabled" enabled={s.almost_enabled}
        textName="almost_text" text={almost} onText={setAlmost} preview={fill(almost, 1)}
        help="Envoyé juste après le tampon qui laisse un seul tampon avant le cadeau (cartes de 3 tampons ou plus)." />
      <AutoBlock title="Rappel du cadeau à récupérer" name={name} enabledName="gift_enabled" enabled={s.gift_enabled}
        textName="gift_text" text={gift} onText={setGift} preview={fill(gift)}
        help="{cadeau} sera remplacé par votre cadeau. Un seul rappel par cadeau.">
        <label htmlFor="gift_days">Envoyé si le cadeau n’est pas récupéré après (jours)</label>
        <input id="gift_days" name="gift_days" type="number" min={2} max={60} defaultValue={s.gift_days} required style={{ maxWidth: 120 }} />
      </AutoBlock>
      <AutoBlock title="Relance des clients absents" name={name} enabledName="winback_enabled" enabled={s.winback_enabled}
        textName="winback_text" text={winback} onText={setWinback} preview={fill(winback)}
        help="{reste} sera remplacé par le nombre de tampons manquants. Une seule relance par absence.">
        <label htmlFor="winback_days">Envoyée après combien de jours sans passage</label>
        <input id="winback_days" name="winback_days" type="number" min={14} max={180} defaultValue={s.winback_days} required style={{ maxWidth: 120 }} />
      </AutoBlock>
      <AutoBlock title="Anniversaire" name={name} enabledName="birthday_enabled" enabled={s.birthday_enabled}
        textName="birthday_text" text={birthday} onText={setBirthday} preview={fill(birthday)}
        help={`Envoyé le jour de l’anniversaire, vers 10 h, aux clients qui ont donné leur date sur leur carte (facultatif pour eux). ${birthdaysKnown} client${birthdaysKnown > 1 ? "s ont" : " a"} donné sa date. {prenom} et {cadeau_anniv} sont remplacés automatiquement.`}>
        <label htmlFor="birthday_gift">Cadeau d’anniversaire annoncé</label>
        <input id="birthday_gift" name="birthday_gift" maxLength={60} required value={bGift} onChange={(e) => setBGift(e.target.value)}
          placeholder="Ex. : un café offert" />
        <p className="small muted" style={{ margin: "4px 0 0" }}>Le client montre le message en caisse : vous lui offrez ce cadeau.</p>
      </AutoBlock>
      <Status state={state} />
      <button className="btn secondaire" disabled={pending} style={{ marginTop: 12 }}>{pending ? "Patientez…" : "Enregistrer les messages automatiques"}</button>
    </form>
  );
}

export function ReviewUrlForm({ estId, url }: { estId: string; url: string | null }) {
  const [state, action, pending] = useActionState(setReviewUrl, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="est" value={estId} />
      <label htmlFor="review_url">Lien d’avis de votre fiche Google</label>
      <input id="review_url" name="url" type="url" inputMode="url" maxLength={300} defaultValue={url ?? ""}
        placeholder="https://g.page/r/…/review" />
      <p className="small muted" style={{ margin: "4px 0 0" }}>
        Sur votre fiche Google (Google Maps ou recherche Google), appuyez sur « Demander des avis » puis copiez le lien. Laissez vide pour retirer le bouton.
      </p>
      <Status state={state} />
      <button className="btn secondaire" disabled={pending} style={{ marginTop: 12 }}>{pending ? "Patientez…" : "Enregistrer le lien"}</button>
    </form>
  );
}

export function LocationForm({ estId, name, address, text }: { estId: string; name: string; address: string | null; text: string | null }) {
  const [state, action, pending] = useActionState(setLocation, undefined);
  const [t, setT] = useState(text ?? "");
  const shown = t.trim() || `Vous passez près de ${name} ? Votre carte est prête.`;
  return (
    <form action={action}>
      <input type="hidden" name="est" value={estId} />
      <label htmlFor="loc_address">Adresse de votre commerce</label>
      <input id="loc_address" name="address" maxLength={200} defaultValue={address ?? ""} autoComplete="street-address"
        placeholder="12 rue des Lois, 31000 Toulouse" data-testid="loc-address" />
      <label htmlFor="loc_text">Texte affiché sur l’iPhone (facultatif)</label>
      <input id="loc_text" name="text" maxLength={80} value={t} onChange={(e) => setT(e.target.value)}
        placeholder={`Vous passez près de ${name} ? Votre carte est prête.`} />
      <NotifPreview name={name} text={shown} />
      <p className="small muted" style={{ margin: "6px 0 0" }}>Sur Android, Google choisit lui-même le texte et la distance.</p>
      <Status state={state} />
      <button className="btn secondaire" disabled={pending} style={{ marginTop: 12 }}>{pending ? "Patientez…" : "Enregistrer l’adresse"}</button>
    </form>
  );
}

export function CancelScheduledButton({ estId, id }: { estId: string; id: string }) {
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button type="button" className="btn secondaire compact" disabled={pending}
        onClick={async () => { setPending(true); const r = await cancelScheduled(estId, id); if (r?.error) setErr(r.error); setPending(false); }}>
        {pending ? "…" : "Annuler"}
      </button>
      {err && <span className="small" role="alert" style={{ color: "var(--err)" }}> {err}</span>}
    </>
  );
}
