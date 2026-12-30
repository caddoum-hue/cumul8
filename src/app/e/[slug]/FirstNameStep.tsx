"use client";
import { useState } from "react";
import { createCard, saveProfile } from "./actions";
import { Coordonnees, type Contact } from "./Coordonnees";
import { textOn } from "@/lib/couleur";

export type Created = { recovery_code: string; access_secret: string };
/** Même règle que la base : lettres, espaces, apostrophes, points, traits d'union. */
const PRENOM = /^\p{L}[\p{L} '’.-]*$/u;

/**
 * Après « Créer ma carte » : prénom obligatoire, email et téléphone facultatifs, visibles par le commerce.
 * La carte n'est créée qu'à la validation : personne n'a de carte sans prénom en quittant la page.
 */
export function FirstNameStep({ slug, name, color, onDone }: { slug: string; name: string; color: string; onDone: (card: Created, firstName: string) => void }) {
  const [first, setFirst] = useState("");
  const [contact, setContact] = useState<Contact>({ email: "", phone: "", optin: false });
  const [card, setCard] = useState<Created | null>(null); // gardée si l'enregistrement échoue : jamais deux cartes
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!PRENOM.test(first.trim())) { setError("Vérifiez votre prénom (lettres uniquement)."); return; }
    setPending(true); setError(null);
    try {
      let c = card;
      if (!c) {
        const r = await createCard(slug);
        if (!r.ok) { setError(r.error); setPending(false); return; }
        c = r.data; setCard(c);
      }
      const r = await saveProfile(slug, { first_name: first, day: "", month: "", ...contact });
      if (r.ok) { onDone(c, r.data.first_name ?? ""); return; }
      setError(r.error);
    } catch { setError("Connexion impossible. Réessayez."); }
    setPending(false);
  };

  return (
    <form className="card" style={{ color: "var(--texte)" }} onSubmit={save} data-testid="etape-prenom">
      <label htmlFor="cc-first">Votre prénom</label>
      <input id="cc-first" autoComplete="given-name" required maxLength={40} value={first} onChange={(e) => setFirst(e.target.value)} aria-describedby="cc-aide" />
      <Coordonnees prefixe="cc" name={name} value={contact} onChange={setContact} />
      <p id="cc-aide" className="small muted" style={{ margin: "6px 0 14px" }}>
        {name} verra ce que vous remplissez, pour vous reconnaître ou vous joindre. Vous pouvez le modifier ou le supprimer depuis votre carte.
      </p>
      <button className="btn large" style={{ background: color, color: textOn(color) }} disabled={pending || !first.trim()}>{pending ? "Création…" : "Valider et créer ma carte"}</button>
      <div role="status" aria-live="polite">{error && <p className="alert err">{error}</p>}</div>
    </form>
  );
}
