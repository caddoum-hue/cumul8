"use client";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/(auth)/actions";

type Field = {
  name: string; label: string; type?: string; autoComplete?: string; required?: boolean;
  placeholder?: string; aide?: string; demi?: boolean; // demi : sur la moitié de la ligne (grand écran)
};

function MotDePasse({ f }: { f: Field }) {
  const [voir, setVoir] = useState(false);
  return (
    <div className="champ-mdp">
      <input id={f.name} name={f.name} type={voir ? "text" : "password"} autoComplete={f.autoComplete} required={f.required ?? true}
        placeholder={f.placeholder} aria-describedby={f.aide ? `${f.name}-aide` : undefined} />
      <button type="button" className="voir-mdp" onClick={() => setVoir(!voir)} aria-label={voir ? "Cacher les caractères" : "Voir les caractères"} aria-pressed={voir}>
        {voir
          ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.8M6.2 6.6C3.8 8.3 2.5 12 2.5 12S6 19 12 19c1.6 0 3-.4 4.3-1" /></svg>
          : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="2.5" /></svg>}
      </button>
    </div>
  );
}

export function AuthForm({
  action, fields, submit, hidden, extra, carte = true,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
  hidden?: Record<string, string>;
  extra?: React.ReactNode;
  carte?: boolean; // false : formulaire sans cadre (déjà dans une carte)
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={carte ? "card" : "form-nu"} noValidate={false}>
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="champs">
        {fields.map((f) => (
          <div key={f.name} className={f.demi ? "demi" : undefined}>
            <label htmlFor={f.name}>{f.label}</label>
            {f.type === "password"
              ? <MotDePasse f={f} />
              : <input id={f.name} name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} required={f.required ?? true}
                  placeholder={f.placeholder} aria-describedby={f.aide ? `${f.name}-aide` : undefined} />}
            {f.aide && <p id={`${f.name}-aide`} className="aide">{f.aide}</p>}
          </div>
        ))}
      </div>
      {extra}
      <div role="status" aria-live="polite">
        {state?.error && <p className="alert err">{state.error}</p>}
        {state?.ok && <p className="alert ok">{state.ok}</p>}
      </div>
      <button className="btn large" disabled={pending} style={{ marginTop: 16 }}>{pending ? "Patientez…" : submit}</button>
    </form>
  );
}
