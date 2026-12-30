"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Ico } from "@/components/espace/Ico";
import { openPortal, startCheckout } from "../../billing-actions";

export function BoutonFormule({ estId, plan, label, fort }: { estId: string; plan: "monthly" | "yearly" | "reserve"; label: string; fort?: boolean }) {
  const [state, action, pending] = useActionState(startCheckout, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="est" value={estId} /><input type="hidden" name="plan" value={plan} />
      <button className={`btn large${fort ? " accent" : " secondaire"}`} disabled={pending} data-testid={`souscrire-${plan}`}>{pending ? "Ouverture du paiement sécurisé…" : <>{label}<Ico n="fleche" size={18} /></>}</button>
      <div role="status" aria-live="polite">{state?.error && <p className="alert err">{state.error}</p>}</div>
    </form>
  );
}

export function BoutonPortail({ estId, label }: { estId: string; label: string }) {
  const [state, action, pending] = useActionState(openPortal, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="est" value={estId} />
      <button className="btn" disabled={pending}>{pending ? "Ouverture…" : label}</button>
      <div role="status" aria-live="polite">{state?.error && <p className="alert err">{state.error}</p>}</div>
    </form>
  );
}

/** Retour de Stripe : on attend la confirmation signée (quelques secondes), en actualisant la page. */
export function AttenteConfirmation() {
  const router = useRouter();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= 10) return;
    const t = setTimeout(() => { router.refresh(); setN(n + 1); }, 3000);
    return () => clearTimeout(t);
  }, [n, router]);
  return n < 10
    ? <p className="alert info" role="status"><strong>Merci !</strong> Nous attendons la confirmation de Stripe. Cette page se met à jour toute seule.</p>
    : <p className="alert info" role="status">La confirmation prend plus de temps que d’habitude. Ne payez pas une deuxième fois : revenez dans quelques minutes, ou écrivez-nous à contact@getcumul8.com.</p>;
}
