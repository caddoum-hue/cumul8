import { supabaseServer } from "@/lib/supabase/server";
import { billingReady } from "@/lib/billing/server";
import { PRICES, euros, yearlySavingCents } from "@/lib/pricing";
import { TVA_MENTION } from "@/lib/legal";
import { openPortal, startCheckout } from "../billing-actions";

export async function Billing({ estId, returned }: { estId: string; returned: boolean }) {
  const sb = await supabaseServer();
  const { data: sub } = await sb.from("billing_subscriptions").select("plan, stripe_status, current_period_end, cancel_at_period_end").eq("establishment_id", estId).maybeSingle();
  return (
    <section className="card" id="abonnement">
      <h2>Abonnement</h2>
      {returned && <p className="alert info">Paiement en cours de vérification. L’abonnement s’affiche ici dès la confirmation de Stripe.</p>}
      {sub ? (
        <p>Formule {sub.plan === "yearly" ? "annuelle" : "mensuelle"} · statut Stripe : <strong>{sub.stripe_status}</strong>
          {sub.current_period_end && <> · échéance le {new Date(sub.current_period_end).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</>}
          {sub.cancel_at_period_end && " · résiliation programmée"}</p>
      ) : <p>Aucun abonnement. Pendant l’essai, rien ne vous est facturé et rien ne sera prélevé automatiquement.</p>}
      {billingReady() ? (
        sub ? (
          <form action={openPortal}><input type="hidden" name="est" value={estId} /><button className="btn secondaire">Gérer ou résilier mon abonnement</button></form>
        ) : (
          <div className="row">
            <form action={startCheckout}><input type="hidden" name="est" value={estId} /><input type="hidden" name="plan" value="monthly" />
              <button className="btn">Souscrire au mensuel · {euros(PRICES.monthlyCents)}/mois</button></form>
            <form action={startCheckout}><input type="hidden" name="est" value={estId} /><input type="hidden" name="plan" value="yearly" />
              <button className="btn secondaire">Souscrire à l’annuel · {euros(PRICES.yearlyCents)}/an ({euros(yearlySavingCents)} d’économie)</button></form>
            <p className="small muted" style={{ flexBasis: "100%", margin: 0 }}>{TVA_MENTION}. En souscrivant, vous acceptez les <a href="/cgv" target="_blank" rel="noopener">conditions générales de vente</a>.</p>
          </div>
        )
      ) : (
        <p className="small muted">Mode pilote : la souscription en ligne n’est pas encore ouverte. Aucun débit.</p>
      )}
    </section>
  );
}
