"use client";
import { useState } from "react";
import { saveProfile } from "./actions";
import { Coordonnees, type Contact } from "./Coordonnees";
import { textOn } from "@/lib/couleur";

/** Juste après la création : prénom, email et téléphone facultatifs, visibles par le commerce. « Passer » n'enregistre rien. */
export function FirstNameStep({ slug, name, color, onDone }: { slug: string; name: string; color: string; onDone: (firstName: string) => void }) {
  const [first, setFirst] = useState("");
  const [contact, setContact] = useState<Contact>({ email: "", phone: "", optin: false });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setPending(true); setError(null);
    try {
      const r = await saveProfile(slug, { first_name: first, day: "", month: "", ...contact });
      if (r.ok) { onDone(r.data.first_name ?? ""); return; }
      setError(r.error);
    } catch { setError("Connexion impossible. Réessayez, ou passez cette étape."); }
    setPending(false);
  };

  return (
    <form className="card" style={{ color: "var(--texte)" }} onSubmit={save} data-testid="etape-prenom">
      <p className="alert ok" role="status" style={{ marginTop: 0 }}>Votre carte est créée.</p>
      <label htmlFor="cc-first">Votre prénom (facultatif)</label>
      <input id="cc-first" autoComplete="given-name" maxLength={40} value={first} onChange={(e) => setFirst(e.target.value)} aria-describedby="cc-aide" />
      <Coordonnees prefixe="cc" name={name} value={contact} onChange={setContact} />
      <p id="cc-aide" className="small muted" style={{ margin: "6px 0 14px" }}>
        {name} verra ce que vous remplissez, pour vous reconnaître ou vous joindre. Vous pouvez le modifier ou le supprimer depuis votre carte.
      </p>
      <button className="btn large" style={{ background: color, color: textOn(color) }} disabled={pending || !(first.trim() || contact.email.trim() || contact.phone.trim())}>{pending ? "Patientez…" : "Continuer"}</button>
      <button type="button" className="btn secondaire" style={{ width: "100%", marginTop: 10 }} disabled={pending} onClick={() => onDone("")}>Passer</button>
      <div role="status" aria-live="polite">{error && <p className="alert err">{error}</p>}</div>
    </form>
  );
}
