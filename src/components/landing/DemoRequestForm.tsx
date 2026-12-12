"use client";
import { useActionState } from "react";
import { submitDemoRequest } from "@/app/actions";

export function DemoRequestForm() {
  const [state, action, pending] = useActionState(submitDemoRequest, undefined);
  if (state?.ok) return <p className="alert ok" role="status">{state.ok}</p>;
  return (
    <form action={action} className="card">
      <label htmlFor="d-business">Nom du commerce</label>
      <input id="d-business" name="business" required maxLength={120} />
      <label htmlFor="d-name">Votre nom</label>
      <input id="d-name" name="name" required maxLength={80} autoComplete="name" />
      <label htmlFor="d-contact">Email ou téléphone professionnel</label>
      <input id="d-contact" name="contact" required maxLength={120} />
      <label htmlFor="d-sector">Activité (facultatif)</label>
      <input id="d-sector" name="sector" maxLength={40} placeholder="coffee shop, snack…" />
      <p className="small muted">Ces informations servent uniquement à vous recontacter pour la démo. Aucune prospection automatique.</p>
      <div role="status" aria-live="polite">{state?.error && <p className="alert err">{state.error}</p>}</div>
      <button className="btn" disabled={pending}>{pending ? "Envoi…" : "Demander une démo à Toulouse"}</button>
    </form>
  );
}
