"use client";
import { useActionState } from "react";
import { submitDemoRequest } from "@/app/actions";

/** Formulaire de la landing : démo en visio (par défaut) ou aperçu personnalisé gratuit de la carte. */
export function DemoRequestForm({ kind = "demo", secteur }: { kind?: "demo" | "apercu"; secteur?: string }) {
  const [state, action, pending] = useActionState(submitDemoRequest, undefined);
  const a = kind === "apercu";
  const id = (s: string) => `${a ? "a" : "d"}-${s}`;
  if (state?.ok) return <p className="alert ok" role="status">{state.ok}</p>;
  return (
    <form action={action} className="card" data-testid={a ? "form-apercu" : "form-demo"}>
      <input type="hidden" name="kind" value={kind} />
      <label htmlFor={id("business")}>Nom du commerce</label>
      <input id={id("business")} name="business" required maxLength={120} />
      {a ? (
        <>
          <label htmlFor={id("link")}>Instagram ou site internet</label>
          <input id={id("link")} name="link" required maxLength={200} placeholder="@moncommerce ou moncommerce.fr" />
          <label htmlFor={id("contact")}>Email ou téléphone professionnel</label>
          <input id={id("contact")} name="contact" required maxLength={120} />
          <label className="case">
            <input type="checkbox" name="logo_ok" /> J’autorise Cumul8 à utiliser mon logo pour préparer la maquette.
          </label>
          <details className="form-details">
            <summary>Ajouter des précisions (facultatif)</summary>
            <label htmlFor={id("name")}>Votre prénom</label>
            <input id={id("name")} name="name" maxLength={80} autoComplete="given-name" />
            <label htmlFor={id("sector")}>Activité</label>
            <input id={id("sector")} name="sector" maxLength={30} placeholder="coffee shop, barbier…" defaultValue={secteur} />
            <label htmlFor={id("city")}>Ville</label>
            <input id={id("city")} name="city" maxLength={80} autoComplete="address-level2" />
          </details>
          <p className="small muted">L’aperçu est une maquette : aucun compte n’est créé et rien n’est publié sans votre accord. Sans votre accord pour le logo, on prépare la maquette avec le nom de votre commerce.</p>
        </>
      ) : (
        <>
          <label htmlFor={id("name")}>Votre nom</label>
          <input id={id("name")} name="name" required maxLength={80} autoComplete="name" />
          <label htmlFor={id("contact")}>Email ou téléphone professionnel</label>
          <input id={id("contact")} name="contact" required maxLength={120} />
          <label htmlFor={id("sector")}>Activité (facultatif)</label>
          <input id={id("sector")} name="sector" maxLength={30} placeholder="coffee shop, snack…" defaultValue={secteur} />
        </>
      )}
      <p className="small muted">Ces informations servent uniquement à vous répondre. Aucune prospection automatique.</p>
      <div role="status" aria-live="polite">{state?.error && <p className="alert err">{state.error}</p>}</div>
      <button className={`btn${a ? " accent" : ""}`} disabled={pending}>
        {pending ? "Envoi…" : a ? "Recevoir mon aperçu gratuit" : "Demander une démo"}
      </button>
    </form>
  );
}
