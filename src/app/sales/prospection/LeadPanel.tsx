"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { telHref } from "@/lib/crm";
import {
  ACTIVITIES, CONFIDENCE, LEVEL_CLASS, STATUSES, TO_CONTACT, activityOf, leadActivity, mapsSearch, rneLocked, scoreLead, statusLabel, type Lead,
} from "@/lib/prospection";
import {
  DM_KEYS, EMAIL_KEYS, MESSAGE_LABELS, buildMessages, followUpDays, mailtoHref, messageFor, suggestedKey, type MessageKey,
} from "@/lib/prospection/messages";
import type { LeadEdit } from "@/lib/prospection/import";
import { leadHistory, patchLead, saveLeadNote, scheduleFollowUp, setLeadStatus, type Result, type StatusInput } from "./actions";
import { copyAndOpen, copyText, frDate, inDays, instagramUrl, parisDay } from "./outils";
import type { HistoryLine } from "./data";

type Tab = "dm" | "email" | "facebook" | "reponses";
const TAB_KEYS: Record<Tab, MessageKey[]> = {
  dm: [...DM_KEYS, "relance_4", "relance_10"], email: [...EMAIL_KEYS, "relance_4", "relance_10"], facebook: ["facebook", "relance_4", "relance_10"],
  reponses: ["rep_papier", "rep_aucun", "rep_digital", "rep_donnees", "rep_stop"],
};
const KIND: Record<string, string> = { dm: "Message", email: "Email", appel: "Appel", visite: "Visite", reponse: "Réponse du commerce", rendez_vous: "Rendez-vous", autre: "Échange" };

export function describeHistory(h: HistoryLine): string {
  const d = h.details ?? {};
  switch (h.action) {
    case "create": return "Fiche créée";
    case "import": return "Fiche importée";
    case "status": return `Statut : ${statusLabel(d.from)} → ${statusLabel(d.to)}`;
    case "stage": return "Étape du pipeline mise à jour";
    case "interaction": return `${KIND[d.kind] ?? "Échange"}${d.variant && d.variant in MESSAGE_LABELS ? ` (${MESSAGE_LABELS[d.variant as MessageKey]})` : ""}${d.summary ? ` : ${d.summary}` : ""}`;
    case "note": return `Note : ${d.text}`;
    case "erreur": return d.text ? `Erreur signalée : ${d.text}` : "Erreur corrigée";
    case "exclure": return d.text ? `Écarté : ${d.text}` : "Remis dans la liste";
    case "debloquer_rne": return `Messages débloqués par un admin : ${d.text}`;
    case "edit": return "Fiche modifiée";
    case "opposition": return "Ne plus contacter";
    default: return h.action;
  }
}

/** Fiche complète : coordonnées, message, suivi. Ouvrir un profil ne change jamais le statut. */
export function LeadPanel({ lead, isAdmin, now, heading = "h2", onContacted }: {
  lead: Lead; isAdmin: boolean; now: string; heading?: "h1" | "h2"; onContacted?: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [info, setInfo] = useState<{ ok: boolean; text: string } | null>(null);
  const [again, setAgain] = useState<StatusInput | null>(null);
  const date = useMemo(() => new Date(now), [now]);
  const score = scoreLead(lead, date);
  const locked = rneLocked(lead);
  const opposed = Boolean(lead.opposed_at);
  const blocked = locked || opposed;
  const firstTab = lead.instagram ? "dm" : lead.email ? "email" : lead.facebook ? "facebook" : "dm";
  const [tab, setTab] = useState<Tab>(firstTab);
  const [key, setKey] = useState<MessageKey>(suggestedKey(lead.contact_count, firstTab));
  const [text, setText] = useState(() => messageFor(lead, key, date));
  const [subject, setSubject] = useState(() => messageFor(lead, "email_objet", date));
  const [history, setHistory] = useState<HistoryLine[] | null>(null);
  const [note, setNote] = useState("");
  const [follow, setFollow] = useState(inDays(4, date));
  const [confirmStop, setConfirmStop] = useState(false);
  const H = heading;

  useEffect(() => {
    let alive = true;
    leadHistory(lead.id).then((h) => { if (alive) setHistory(h); });
    return () => { alive = false; };
  }, [lead]);

  const run = (fn: () => Promise<Result>, done: string, after?: () => void) => start(async () => {
    const r = await fn();
    setInfo({ ok: r.ok, text: r.ok ? done : r.error });
    if (r.ok) { after?.(); router.refresh(); }
  });
  const choose = (t: Tab, k: MessageKey = t === "reponses" ? "rep_aucun" : suggestedKey(lead.contact_count, t)) => {
    setTab(t); setKey(k); setText(messageFor(lead, k, date));
  };
  const say = (copied: boolean, ok: string) => setInfo({ ok: copied, text: copied ? ok : "Copie refusée par le navigateur : sélectionnez le message et copiez-le." });

  const sendStatus = (input: StatusInput, done: string) => start(async () => {
    const r = await setLeadStatus(input);
    if (!r.ok && r.code === "recently_contacted") { setAgain(input); setInfo(null); return; }
    setAgain(null);
    setInfo({ ok: r.ok, text: r.ok ? done : r.error });
    if (r.ok) { router.refresh(); if (input.kind && input.kind !== "reponse") onContacted?.(); }
  });
  const contacted = () => {
    const days = followUpDays(lead.contact_count);
    sendStatus({
      id: lead.id, status: tab === "email" ? "email_envoye" : "dm_envoye", kind: tab === "email" ? "email" : "dm", variant: key,
      note: tab === "facebook" ? "Message Facebook" : "", followOn: days ? inDays(days) : "",
    }, days ? `Noté. Relance prévue le ${frDate(inDays(days))}.` : "Noté. Plus de relance prévue pour ce commerce.");
  };

  // Fiche bloquée : on note seulement un message déjà parti. Pas de relance programmée, le blocage reste.
  const alreadySent = () => sendStatus({
    id: lead.id, status: tab === "email" ? "email_envoye" : "dm_envoye", kind: "autre",
    note: `Message ${{ dm: "Instagram", email: "email", facebook: "Facebook", reponses: "" }[tab]} déjà envoyé, noté sur une fiche bloquée (refus au registre)`,
  }, "Message noté. Aucune relance prévue, la fiche reste bloquée.");

  const contacts = [lead.instagram && `Instagram : ${instagramUrl(lead.instagram)}`, lead.email && `Email : ${lead.email}`, lead.phone && `Téléphone : ${lead.phone}`,
    lead.facebook && `Facebook : ${lead.facebook}`, lead.website && `Site : ${lead.website}`, lead.address && `Adresse : ${lead.address}, ${lead.postal_code ?? ""} ${lead.city ?? ""}`].filter(Boolean) as string[];
  const conf = lead.instagram_confidence ? CONFIDENCE[lead.instagram_confidence] : null;
  const search = `https://www.google.com/search?q=${encodeURIComponent(`${lead.business_name.replace(/\s*\(.*\)/, "")} ${lead.address ?? ""} ${lead.city ?? ""} instagram`)}`;
  const channelReady = tab === "dm" ? lead.instagram : tab === "email" ? lead.email : tab === "facebook" ? lead.facebook : null;

  return (
    <article className="lead" data-testid="lead">
      <header className="lead-tete">
        <div>
          <H>{lead.business_name}</H>
          <p className="muted small">{activityOf(leadActivity(lead)).label} · {[lead.address, lead.postal_code, lead.city].filter(Boolean).join(" ")}{lead.district ? ` · ${lead.district}` : ""}</p>
        </div>
        <div className="lead-score"><span className={`pot ${LEVEL_CLASS[score.level]}`}>{score.total}/100</span><span className="tag" data-testid="statut">{statusLabel(lead.status)}</span></div>
      </header>

      {opposed && <p className="opposition">Ce commerce a demandé à ne plus être contacté. Aucun message, appel ni visite.</p>}
      {locked && !opposed && (
        <div className="alerte-registre">
          <strong>Refus de prospection au registre.</strong> Cette entreprise s’oppose à l’utilisation de ses données du registre à des fins de prospection. Les messages sont bloqués.
          {isAdmin && <details><summary>Débloquer cette fiche (admin)</summary>
            <form action={(f) => run(() => saveLeadNote({ id: lead.id, type: "debloquer_rne", text: String(f.get("raison")) }), "Messages débloqués pour ce commerce.")}>
              <label htmlFor={`rne-${lead.id}`}>Raison (conservée dans l’historique)</label>
              <input id={`rne-${lead.id}`} name="raison" required maxLength={300} placeholder="Ex. le commerce nous a écrit en premier" />
              <button className="btn secondaire compact" disabled={pending}>Débloquer</button>
            </form></details>}
        </div>
      )}
      {lead.excluded_reason && <p className="alerte-registre">Écarté : {lead.excluded_reason} <button className="lien-btn" disabled={pending} onClick={() => run(() => saveLeadNote({ id: lead.id, type: "exclure", text: "" }), "Remis dans la liste.")}>Remettre dans la liste</button></p>}
      {lead.contact_count > 0 && <p className="deja">Déjà contacté {lead.contact_count} fois{lead.last_contact_at ? `, dernier contact le ${frDate(lead.last_contact_at)}` : ", date inconnue"} ({KIND[lead.last_contact_kind ?? ""] ?? "ancienne base"}).{lead.next_due && ` Relance prévue le ${frDate(lead.next_due)}.`}{lead.contact_count >= 3 && " Trois messages envoyés : ne plus relancer."}</p>}
      {lead.error_note && <p className="alerte-registre">Erreur signalée : {lead.error_note} <button className="lien-btn" disabled={pending} onClick={() => run(() => saveLeadNote({ id: lead.id, type: "erreur", text: "" }), "Erreur marquée comme corrigée.")}>C’est corrigé</button></p>}

      <div className="lead-grille">
        <section className="card">
          <h3>Coordonnées</h3>
          <dl className="coord">
            <dt>Instagram</dt><dd>{conf && <span title={conf.label}>{conf.icon} </span>}{lead.instagram ? <a href={instagramUrl(lead.instagram)} target="_blank" rel="noopener noreferrer">@{lead.instagram}</a> : "Introuvable"}
              {conf && lead.instagram && <small> {conf.label}{lead.instagram_checked_on && `, vérifié le ${frDate(lead.instagram_checked_on)}`}</small>}
              {lead.instagram_evidence && <small className="bloc">{lead.instagram_evidence}</small>}</dd>
            <dt>Email</dt><dd>{lead.email ?? "Non trouvé"}</dd>
            <dt>Téléphone</dt><dd>{lead.phone && !opposed ? <a href={telHref(lead.phone)}>{lead.phone}</a> : lead.phone ?? "Non trouvé"}</dd>
            <dt>Facebook</dt><dd>{lead.facebook ? <a href={lead.facebook} target="_blank" rel="noopener noreferrer">Voir la page</a> : "Non trouvé"}</dd>
            {lead.tiktok && <><dt>TikTok</dt><dd><a href={lead.tiktok} target="_blank" rel="noopener noreferrer">Voir le compte</a></dd></>}
            <dt>Site</dt><dd>{lead.website ? <a href={lead.website} target="_blank" rel="noopener noreferrer">{lead.website.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}</a> : "Non trouvé"}</dd>
          </dl>
          <div className="boutons">
            <a className="btn secondaire compact" href={mapsSearch(lead)} target="_blank" rel="noopener noreferrer">Voir l’établissement</a>
            <button className="btn secondaire compact" onClick={async () => say(await copyText([lead.business_name, ...contacts].join("\n")), "Coordonnées copiées.")}>Copier les coordonnées</button>
            {!lead.instagram && !opposed && <a className="btn secondaire compact" href={search} target="_blank" rel="noopener noreferrer">Chercher son Instagram</a>}
          </div>
          <h3>Événement</h3>
          <p className="small">
            {lead.event_type === "ouverture" ? "Création au registre" : lead.event_type === "reprise" ? "Reprise au registre" : "Aucun événement connu"}{lead.event_on && ` du ${frDate(lead.event_on)}`}.{" "}
            {lead.opening_verified ? <strong>Ouverture au public vérifiée{lead.opening_on && ` le ${frDate(lead.opening_on)}`}.</strong> : "Ouverture au public non vérifiée."}{" "}
            {lead.opening_note} {lead.opening_proof && <a href={lead.opening_proof} target="_blank" rel="noopener noreferrer">Preuve</a>}
          </p>
          <p className="small muted">{[lead.legal_name && `Société : ${lead.legal_name}`, lead.trade_sign && `Enseigne au registre : ${lead.trade_sign}`, lead.siret && `SIRET ${lead.siret}`].filter(Boolean).join(" · ")}
            {" "}{lead.registry_url && <a href={lead.registry_url} target="_blank" rel="noopener noreferrer">Fiche officielle</a>}
            {lead.data_source && <><br />Source : {lead.source_url ? <a href={lead.source_url} target="_blank" rel="noopener noreferrer">{lead.data_source}</a> : lead.data_source}{lead.verified_on && `, vérifié le ${frDate(lead.verified_on)}`}</>}</p>
          <details><summary>Pourquoi {score.total}/100 ?</summary>
            <ul className="score">{score.lines.map((l) => <li key={l.label}><span><strong>{l.label}</strong><small>{l.why}</small></span><b>{l.points}/{l.max}</b></li>)}</ul>
            <p className="small muted">Ne pas savoir si un commerce a déjà une carte de fidélité ne compte ni en bien ni en mal.</p>
          </details>
        </section>

        <section className="card">
          <h3>Message</h3>
          <div className="onglets-msg" role="tablist" aria-label="Canal">
            {(["dm", "email", "facebook", "reponses"] as Tab[]).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => choose(t)}>{{ dm: "Instagram", email: "Email", facebook: "Facebook", reponses: "Réponses" }[t]}</button>
            ))}
          </div>
          <label htmlFor={`var-${lead.id}`}>{tab === "reponses" ? "Situation" : "Variante"}</label>
          <select id={`var-${lead.id}`} value={key} onChange={(e) => choose(tab, e.target.value as MessageKey)}>
            {TAB_KEYS[tab].map((k) => <option key={k} value={k}>{MESSAGE_LABELS[k]}{lead.messages[k] ? " (modifié)" : ""}</option>)}
          </select>
          {tab === "email" && <><label htmlFor={`obj-${lead.id}`}>Objet</label><input id={`obj-${lead.id}`} value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} /></>}
          <label htmlFor={`msg-${lead.id}`}>Texte</label>
          <textarea id={`msg-${lead.id}`} rows={tab === "email" ? 12 : 6} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="boutons">
            {tab === "dm" && <button className="btn" disabled={blocked || !lead.instagram} onClick={async () => say(await copyAndOpen(text, instagramUrl(lead.instagram!)), "Message copié. Collez-le dans la conversation Instagram.")}>Copier DM et ouvrir Instagram</button>}
            {tab === "email" && (blocked || !lead.email
              ? <button className="btn" disabled>Préparer l’email</button>
              : <a className="btn" href={mailtoHref(lead.email, subject, text)}>Préparer l’email</a>)}
            {tab === "facebook" && <button className="btn" disabled={blocked || !lead.facebook} onClick={async () => say(await copyAndOpen(text, lead.facebook!), "Message copié. Collez-le dans la conversation Facebook.")}>Copier le message et ouvrir Facebook</button>}
            {!opposed && !(locked && tab !== "reponses") && <button className="btn secondaire" onClick={async () => say(await copyText(tab === "email" ? `${subject}\n\n${text}` : text), "Message copié.")}>Copier</button>}
          </div>
          <div className="boutons">
            <button className="lien-btn" disabled={pending || opposed} onClick={() => run(async () => {
              const r = await saveLeadNote({ id: lead.id, type: "message", text, key });
              return r.ok && tab === "email" ? saveLeadNote({ id: lead.id, type: "message", text: subject, key: "email_objet" }) : r;
            }, "Votre version est enregistrée pour ce commerce.")}>Enregistrer ma version</button>
            <button className="lien-btn" disabled={pending} onClick={() => { const m = buildMessages(lead, date); setText(m[key]); if (tab === "email") setSubject(m.email_objet); if (lead.messages[key]) run(() => saveLeadNote({ id: lead.id, type: "message", text: "", key }), "Modèle d’origine rétabli."); }}>Rétablir le modèle</button>
          </div>
          {tab !== "reponses" && !blocked && !channelReady && <p className="small muted">Pas de contact {tab === "dm" ? "Instagram" : tab === "email" ? "email" : "Facebook"} pour ce commerce.</p>}
          {tab !== "reponses" && locked && !opposed && <div className="alerte-registre"><strong>Messages bloqués.</strong> Cette entreprise a refusé la prospection au registre. Passez plutôt sur place.
            {TO_CONTACT.includes(lead.status) && <div className="boutons"><button className="btn secondaire compact" disabled={pending} onClick={alreadySent}>Message déjà envoyé</button></div>}</div>}
          {tab !== "reponses" && !locked && <button className="btn succes large" disabled={pending || blocked || !channelReady} onClick={contacted}>J’ai envoyé ce message</button>}
          {again && <div className="alerte-registre">Ce commerce a déjà été contacté il y a moins de 3 jours. <button className="lien-btn" disabled={pending} onClick={() => sendStatus({ ...again, force: true }, "Contact noté.")}>Noter quand même</button> <button className="lien-btn" onClick={() => setAgain(null)}>Annuler</button></div>}
          <div role="status" aria-live="polite">{info && <p className={`alert ${info.ok ? "ok" : "err"}`}>{info.text}</p>}</div>
        </section>

        <section className="card">
          <h3>Suivi</h3>
          <label htmlFor={`st-${lead.id}`}>Statut</label>
          <select id={`st-${lead.id}`} value={lead.status} disabled={pending || opposed} onChange={(e) => {
            if (e.target.value === "ne_plus_contacter") return setConfirmStop(true);
            const status = e.target.value as StatusInput["status"];
            sendStatus({ id: lead.id, status, kind: status === "a_repondu" ? "reponse" : "" }, `Statut : ${statusLabel(status)}.`);
          }}>
            {STATUSES.filter(([k]) => k !== "client_payant" || isAdmin || lead.status === k).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {!opposed && <>
            <label htmlFor={`rel-${lead.id}`}>Relancer le</label>
            <div className="ligne"><input id={`rel-${lead.id}`} type="date" min={parisDay(date)} value={follow} onChange={(e) => setFollow(e.target.value)} />
              <button className="btn secondaire compact" disabled={pending} onClick={() => run(() => scheduleFollowUp(lead.id, follow), `Relance programmée le ${frDate(follow)}.`)}>Programmer</button></div>
          </>}
          <label htmlFor={`note-${lead.id}`}>Note</label>
          <textarea id={`note-${lead.id}`} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. la gérante est là le matin" />
          <div className="boutons">
            <button className="btn secondaire compact" disabled={pending || !note.trim()} onClick={() => run(() => saveLeadNote({ id: lead.id, type: "note", text: note }), "Note ajoutée.", () => setNote(""))}>Ajouter la note</button>
            <button className="btn secondaire compact" disabled={pending || !note.trim()} onClick={() => run(() => saveLeadNote({ id: lead.id, type: "erreur", text: note }), "Erreur signalée.", () => setNote(""))}>Signaler une erreur</button>
          </div>
          {!opposed && !confirmStop && <button className="lien-btn danger" onClick={() => setConfirmStop(true)}>Ne plus contacter</button>}
          {confirmStop && !opposed && <div className="opposition">Les coordonnées seront effacées et le commerce ne pourra plus être réimporté.
            <div className="boutons"><button className="btn danger compact" disabled={pending} onClick={() => { setConfirmStop(false); sendStatus({ id: lead.id, status: "ne_plus_contacter" }, "Opposition enregistrée."); }}>Confirmer</button>
              <button className="btn secondaire compact" onClick={() => setConfirmStop(false)}>Annuler</button></div></div>}
          {lead.notes && <><h3>Informations</h3><p className="small">{lead.notes}</p></>}
          <h3>Historique</h3>
          {history === null ? <p className="small muted">Chargement…</p> : (
            <ol className="historique">{history.filter((h) => h.action !== "stage").map((h) => <li key={h.id}><span className="small muted">{new Date(h.created_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}</span><br />{describeHistory(h)}</li>)}</ol>
          )}
        </section>
      </div>
      {!opposed && <EditForm lead={lead} pending={pending} onSave={(d) => run(() => patchLead(lead.id, d), "Fiche enregistrée.")} />}
    </article>
  );
}

type Field = [name: keyof LeadEdit & keyof Lead, label: string, type?: string];
const FIELDS: Field[] = [
  ["business_name", "Nom"], ["legal_name", "Raison sociale"], ["address", "Adresse"], ["postal_code", "Code postal"], ["city", "Ville"], ["district", "Quartier"],
  ["instagram", "Compte Instagram (sans @)"], ["instagram_evidence", "Indice qui le confirme"], ["email", "Email professionnel"], ["phone", "Téléphone"],
  ["facebook", "Page Facebook (lien)"], ["tiktok", "TikTok (lien)"], ["website", "Site (lien)"], ["event_on", "Date de l’événement", "date"],
  ["opening_on", "Ouvert au public le", "date"], ["opening_proof", "Preuve de l’ouverture (lien)"],
];

function EditForm({ lead, pending, onSave }: { lead: Lead; pending: boolean; onSave: (d: LeadEdit) => void }) {
  const id = (f: string) => `ed-${f}-${lead.id}`;
  const submit = (f: FormData) => {
    // Seuls les champs réellement modifiés partent : une modification faite ailleurs n'est pas écrasée.
    const d: Record<string, unknown> = {};
    for (const [name] of FIELDS) {
      const v = String(f.get(name) ?? "").trim();
      if (v !== String(lead[name] ?? "")) d[name] = v;
    }
    for (const name of ["activity", "event_type", "instagram_confidence", "notes"] as const) {
      const v = String(f.get(name) ?? "").trim();
      if (v !== String(name === "activity" ? leadActivity(lead) : lead[name] ?? "")) d[name] = v;
    }
    if (typeof d.instagram === "string") {
      const m = d.instagram.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
      d.instagram = (m ? m[1] : d.instagram).replace(/^@/, "");
      d.instagram_checked_on = parisDay(new Date());
    }
    if (f.get("opening_verified") === "on" !== lead.opening_verified) d.opening_verified = f.get("opening_verified") === "on";
    const ind = { oui: true, non: false, "": null }[String(f.get("independent"))] ?? null;
    if (ind !== lead.independent) d.independent = ind;
    if (Object.keys(d).length) onSave(d as LeadEdit);
  };
  return (
    <details className="card">
      <summary>Modifier la fiche</summary>
      <form action={submit} key={JSON.stringify([lead.instagram, lead.email, lead.business_name, lead.activity, lead.phone, lead.opening_verified])}>
        <div className="grille">
          {FIELDS.map(([name, label, type]) => <div key={name}><label htmlFor={id(name)}>{label}</label><input id={id(name)} name={name} type={type ?? "text"} defaultValue={String(lead[name] ?? "")} /></div>)}
          <div><label htmlFor={id("activity")}>Activité</label><select id={id("activity")} name="activity" defaultValue={leadActivity(lead)}>{Object.entries(ACTIVITIES).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}</select></div>
          <div><label htmlFor={id("event_type")}>Événement</label><select id={id("event_type")} name="event_type" defaultValue={lead.event_type ?? ""}><option value="">Inconnu</option><option value="ouverture">Ouverture</option><option value="reprise">Reprise</option></select></div>
          <div><label htmlFor={id("conf")}>Confiance Instagram</label><select id={id("conf")} name="instagram_confidence" defaultValue={lead.instagram_confidence ?? ""}><option value="">Non évaluée</option>{Object.entries(CONFIDENCE).map(([k, c]) => <option key={k} value={k}>{c.icon} {c.label}</option>)}</select></div>
          <div><label htmlFor={id("ind")}>Indépendant</label><select id={id("ind")} name="independent" defaultValue={lead.independent === null ? "" : lead.independent ? "oui" : "non"}><option value="">Non vérifié</option><option value="oui">Oui</option><option value="non">Non (réseau, franchise)</option></select></div>
        </div>
        <label className="case"><input type="checkbox" name="opening_verified" defaultChecked={lead.opening_verified} /> Ouverture au public vérifiée (autorise les félicitations)</label>
        <label htmlFor={id("notes")}>Informations</label><textarea id={id("notes")} name="notes" rows={2} maxLength={2000} defaultValue={lead.notes ?? ""} />
        <button className="btn" disabled={pending}>Enregistrer la fiche</button>
      </form>
    </details>
  );
}
