"use client";
import { useActionState } from "react";

type State = { error?: string; ok?: string; link?: string } | undefined;

/** Formulaire générique branché sur une Server Action, avec retour accessible. */
export function FormAction({
  action, children, submit, className = "card",
}: {
  action: (s: State, f: FormData) => Promise<State>;
  children: React.ReactNode;
  submit: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className}>
      {children}
      <div role="status" aria-live="polite">
        {state?.error && <p className="alert err">{state.error}</p>}
        {state?.ok && <p className="alert ok">{state.ok}</p>}
        {state?.link && <p className="code small" style={{ wordBreak: "break-all", fontSize: "0.85rem" }} data-testid="invite-link">{state.link}</p>}
      </div>
      <button className="btn" disabled={pending} style={{ marginTop: 12 }}>{pending ? "Patientez…" : submit}</button>
    </form>
  );
}
