"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/(auth)/actions";

type Field = { name: string; label: string; type?: string; autoComplete?: string; required?: boolean };

export function AuthForm({
  action, fields, submit, hidden, extra,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
  hidden?: Record<string, string>;
  extra?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="card" noValidate={false}>
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => (
        <div key={f.name}>
          <label htmlFor={f.name}>{f.label}</label>
          <input id={f.name} name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} required={f.required ?? true} />
        </div>
      ))}
      {extra}
      <div role="status" aria-live="polite">
        {state?.error && <p className="alert err">{state.error}</p>}
        {state?.ok && <p className="alert ok">{state.ok}</p>}
      </div>
      <button className="btn large" disabled={pending} style={{ marginTop: 14 }}>{pending ? "Patientez…" : submit}</button>
    </form>
  );
}
