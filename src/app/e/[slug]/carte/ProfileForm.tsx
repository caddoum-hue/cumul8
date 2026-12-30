"use client";
import { useState } from "react";
import { telLisible } from "@/lib/telephone";
import { Coordonnees, type Contact } from "../Coordonnees";
import { deleteProfile, saveProfile, type CardProfile } from "../actions";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/**
 * Prénom, email, téléphone (visibles par le commerce) et date d'anniversaire (jamais montrée), facultatifs.
 * Tout sauf l'anniversaire est aussi proposé juste après la création de la carte (FirstNameStep).
 */
export function ProfileForm({ slug, name, initial }: { slug: string; name: string; initial: CardProfile | null }) {
  const [profile, setProfile] = useState(initial);
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState(initial?.first_name ?? "");
  const [contact, setContact] = useState<Contact>({ email: initial?.email ?? "", phone: initial?.phone ? telLisible(initial.phone) : "", optin: initial?.optin ?? false });
  const [day, setDay] = useState(initial?.birth_day ? String(initial.birth_day) : "");
  const [month, setMonth] = useState(initial?.birth_month ? String(initial.birth_month) : "");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; err?: string } | null>(null);

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setPending(true); setMsg(null);
    try {
      const r = await saveProfile(slug, { first_name: first, day, month, ...contact });
      if (r.ok) { setProfile(r.data); setOpen(false); setMsg({ ok: "C’est noté, merci !" }); }
      else setMsg({ err: r.error });
    } catch { setMsg({ err: "Connexion impossible. Réessayez." }); }
    setPending(false);
  };
  const remove = async () => {
    setPending(true); setMsg(null);
    try {
      const r = await deleteProfile(slug);
      if (r.ok) { setProfile(null); setFirst(""); setContact({ email: "", phone: "", optin: false }); setDay(""); setMonth(""); setConsent(false); setOpen(false); setMsg({ ok: "Informations supprimées." }); }
      else setMsg({ err: r.error });
    } catch { setMsg({ err: "Connexion impossible. Réessayez." }); }
    setPending(false);
  };

  const summary = profile && [
    profile.first_name,
    profile.email,
    profile.phone && telLisible(profile.phone),
    profile.birth_day && profile.birth_month ? `anniversaire le ${profile.birth_day} ${MONTHS[profile.birth_month - 1]}` : null,
  ].filter(Boolean).join(", ");

  return (
    <section className="card" data-testid="profil">
      <h2>Vos informations</h2>
      {!open && (
        <>
          <p className="small" style={{ marginTop: 0 }}>
            {summary
              ? <>Enregistré : <strong>{summary}</strong>.{!profile?.birth_day && <> Ajoutez votre date d’anniversaire et {name} pourra vous le souhaiter, parfois avec une surprise.</>}</>
              : <>Facultatif : donnez votre prénom et votre date d’anniversaire, et {name} pourra vous souhaiter votre anniversaire, parfois avec une surprise.</>}
          </p>
          <div className="row">
            <button className="btn secondaire" onClick={() => { setOpen(true); setMsg(null); }}>{profile ? "Modifier" : "Ajouter"}</button>
            {profile && <button className="btn secondaire" disabled={pending} onClick={remove}>Supprimer</button>}
          </div>
        </>
      )}
      {open && (
        <form onSubmit={save}>
          <label htmlFor="pf-first">Prénom (facultatif)</label>
          <input id="pf-first" autoComplete="given-name" maxLength={40} value={first} onChange={(e) => setFirst(e.target.value)} />
          <Coordonnees prefixe="pf" name={name} value={contact} onChange={setContact} />
          <p className="small" style={{ margin: "14px 0 0" }}><strong>Votre anniversaire (facultatif)</strong></p>
          <div className="profil-dates">
            <div>
              <label htmlFor="pf-day">Jour</label>
              <select id="pf-day" value={day} onChange={(e) => setDay(e.target.value)}>
                <option value="">—</option>
                {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pf-month">Mois</label>
              <select id="pf-month" value={month} onChange={(e) => setMonth(e.target.value)}>
                <option value="">—</option>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </div>
          </div>
          <p className="small muted" style={{ margin: "6px 0 0" }}>{name} voit votre prénom, votre email et votre téléphone, jamais votre date d’anniversaire. Le message d’anniversaire arrive sur votre carte Wallet.</p>
          <label className="case" style={{ marginTop: 10, fontWeight: 500 }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
            <span className="small">J’accepte que {name} voie mon prénom et mes coordonnées, et que ma date serve à me souhaiter mon anniversaire. Je peux les supprimer à tout moment ici.</span>
          </label>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" disabled={pending || !consent}>{pending ? "Patientez…" : "Enregistrer"}</button>
            <button type="button" className="btn secondaire" onClick={() => setOpen(false)}>Annuler</button>
          </div>
        </form>
      )}
      <div role="status" aria-live="polite">
        {msg?.ok && <p className="alert ok">{msg.ok}</p>}
        {msg?.err && <p className="alert err">{msg.err}</p>}
      </div>
    </section>
  );
}
