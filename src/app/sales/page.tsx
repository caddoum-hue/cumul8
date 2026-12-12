import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { Calculator } from "@/components/landing/Calculator";
import { currentUser } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";
import { ProspectForm, type Prospect } from "./ProspectForm";
import { STAGES } from "./stages";

export const metadata: Metadata = { title: "Cumul8 Sales", robots: { index: false, follow: false } };

export default async function Page() {
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion?suite=/sales");
  const { data: access } = await sb.rpc("my_platform_access");
  if (!access?.sales && !access?.admin) notFound();
  const { data } = await sb.from("prospects").select("*").eq("assigned_to", user.id).order("updated_at", { ascending: false });
  const prospects = (data ?? []) as Prospect[];
  return (
    <>
      <TopBar right={<form action={signOut}><button className="btn secondaire" style={{ minHeight: 36, padding: "4px 12px" }}>Déconnexion</button></form>} />
      <main className="wrap-wide">
        <h1>Cumul8 Sales</h1>
        <p className="muted">Vous voyez uniquement vos dossiers. Les clients finaux des commerces ne sont jamais visibles ici.</p>
        <section className="card"><h2>Nouveau prospect</h2><ProspectForm isAdmin={Boolean(access?.admin)} /></section>
        {STAGES.map(([stage, label]) => {
          const list = prospects.filter((p) => p.stage === stage);
          return (
            <section key={stage} className="card">
              <h2>{label} ({list.length})</h2>
              {list.length === 0 ? <p className="muted small">Aucun dossier.</p> : list.map((p) => (
                <details key={p.id} style={{ borderTop: "1px solid var(--bord)", padding: "8px 0" }}>
                  <summary style={{ cursor: "pointer" }}><strong>{p.business_name}</strong> <span className="small muted">{p.city} · {p.next_action ?? "pas d’action prévue"}{p.next_action_on ? ` le ${new Date(p.next_action_on).toLocaleDateString("fr-FR")}` : ""}</span></summary>
                  <ProspectForm p={p} isAdmin={Boolean(access?.admin)} />
                </details>
              ))}
            </section>
          );
        })}
        <section className="card">
          <h2>Commissions</h2>
          <p className="muted">Barème désactivé tant que le contrat commercial n’est pas validé. Aucune commission n’est due sur une démo ou un essai gratuit.</p>
        </section>
        <section><h2>Calculateur pour le rendez-vous</h2><Calculator /></section>
      </main>
    </>
  );
}
