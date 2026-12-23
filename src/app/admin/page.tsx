import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { EspaceCorps, EspaceTete } from "@/components/EspaceTete";
import { FormAction } from "@/components/FormAction";
import { currentUser } from "@/lib/supabase/server";
import { euros } from "@/lib/pricing";
import { MfaGate } from "./MfaGate";
import { DemoRequests, EstablishmentsTable, SalesTable } from "./AdminWidgets";
import { grantSales } from "./actions";
import { AcquisitionSection, PERIODES, VariantesSection } from "./Acquisition";
import { signOut } from "@/app/(auth)/actions";

export const metadata: Metadata = { title: "Cumul8 Admin", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion?suite=/admin");
  const { data: access } = await sb.rpc("my_platform_access");
  if (!access?.admin_flag) notFound();
  const top = <EspaceTete libelle="Admin" accueil="/admin" droite={<>
    <Link href="/manager" className="espace-lien masque-mobile">Mes établissements</Link>
    <form action={signOut}><button className="btn fantome compact">Déconnexion</button></form>
  </>} />;
  if (!access.admin) {
    const { data: factors } = await sb.auth.mfa.listFactors();
    return <>{top}<EspaceCorps etroit><h1>Cumul8 Admin</h1><MfaGate hasFactor={(factors?.totp ?? []).some((f) => f.status === "verified")} /></EspaceCorps></>;
  }
  const demande = Number((await searchParams).jours);
  const jours = (PERIODES as readonly number[]).includes(demande) ? demande : 30;
  const [ov, ests, reqs, sales, acq, ab] = await Promise.all([
    sb.rpc("admin_overview"), sb.rpc("admin_list_establishments"), sb.rpc("admin_list_demo_requests"), sb.rpc("admin_list_sales"),
    sb.rpc("admin_acquisition", { p_days: jours }), sb.rpc("admin_variantes", { p_days: jours }),
  ]);
  const o = ov.data ?? {};
  const tiles: [string, string | number][] = [
    ["Pilotes en essai", o.pilots_in_trial], ["Essais terminés sans souscription", o.trial_ended], ["Abonnements payants", o.subscriptions_active], ["Abonnés, essai en cours", o.subscriptions_scheduled],
    ["Impayés", o.past_due], ["Résiliations", o.canceled], ["Désactivés", o.disabled], ["Non activés", o.drafts],
    ["MRR (hors essais et tests)", euros(o.mrr_cents ?? 0)], ["Encaissé net (Stripe)", euros(o.collected_cents ?? 0)], ["Demandes de démo à distribuer", o.demo_requests_new],
  ];
  return (
    <>
      {top}
      <EspaceCorps>
        <div className="entete-page"><div><p className="kicker">Plateforme</p><h1>Cumul8 Admin</h1></div></div>
        <div className="kpis-grille">
          {tiles.map(([l, v]) => <div key={l} className="kpi"><div className="small muted">{l}</div><div className="val">{v ?? 0}</div></div>)}
        </div>
        <p className="small muted">Encaissements : uniquement ceux confirmés par un webhook Stripe signé. Facturation fermée pendant le pilote.</p>
        <AcquisitionSection data={acq.data ?? null} jours={jours} erreur={!!acq.error} />
        <VariantesSection rows={ab.data ?? null} erreur={!!ab.error} />
        <section className="card"><h2>Commerces</h2><EstablishmentsTable rows={ests.data ?? []} /></section>
        <section className="card"><h2>Demandes de démo</h2><DemoRequests rows={reqs.data ?? []} sales={sales.data ?? []} /></section>
        <section className="card">
          <h2>Commerciaux</h2>
          <SalesTable rows={sales.data ?? []} />
          <FormAction action={grantSales} submit="Donner le rôle commercial" className="">
            <label htmlFor="email">Email d’un compte existant</label>
            <input id="email" name="email" type="email" required />
          </FormAction>
        </section>
      </EspaceCorps>
    </>
  );
}
