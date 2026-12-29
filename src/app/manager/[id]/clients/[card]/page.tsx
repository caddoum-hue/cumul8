import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { Entete } from "@/components/espace/ui";
import { GROUPS } from "../../groupes";

export const metadata: Metadata = { title: "Fiche client", robots: { index: false, follow: false } };

type Detail = {
  card_ref: string; first_name?: string | null; created_at: string; revoked_at: string | null; stamp_balance: number; threshold: number;
  wallet: ("apple" | "google")[]; groups: string[];
  events: { kind: "stamp" | "stamp_reversal" | "reward_redeemed" | "paper_import" | "paper_import_reversal"; delta: number; created_at: string; reason: string | null; by?: string | null }[];
  messages: { kind: string; body: string; created_at: string }[];
};
const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "medium", timeStyle: "short" });
const EVENT = { stamp: "Tampon", stamp_reversal: "Tampon annulé", reward_redeemed: "Cadeau remis", paper_import: "Carte papier reprise", paper_import_reversal: "Reprise papier annulée" } as const;
const MSG: Record<string, string> = { promo: "Message", cadeau: "Rappel cadeau", relance: "Relance", bienvenue: "Bienvenue", presque: "Plus qu’un tampon", anniversaire: "Anniversaire" };

export default async function Page({ params }: { params: Promise<{ id: string; card: string }> }) {
  const { id, card } = await params;
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion");
  if (!/^[0-9a-f-]{36}$/.test(card)) notFound();
  const { data, error } = await sb.rpc("owner_client_detail", { p_est: id, p_card: card });
  if (error || !data) notFound();
  const d = data as Detail;
  return (
    <>
      <Entete titre={d.first_name ?? <>Carte <span className="cl-ref">{d.card_ref}</span></>} sous={<>{d.first_name && `Carte ${d.card_ref}. `}Créée le {fmt(d.created_at)}{d.revoked_at && ", remplacée depuis (récupérée sur un autre téléphone)"}</>}>
        <Link className="btn secondaire compact" href={`/manager/${id}/clients`}>Tous les clients</Link>
      </Entete>
      <section className="card">
        <div className="stat-ligne">
          <span>Tampons : <strong>{d.stamp_balance} / {d.threshold}</strong></span>
          <span>Wallet : <strong>{d.wallet.length ? d.wallet.map((w) => (w === "apple" ? "Apple" : "Google")).join(" et ") : "non"}</strong></span>
          {d.groups.length > 0 && <span>Groupes : <strong>{d.groups.map((g) => GROUPS.find((x) => x.key === g)?.label).join(", ")}</strong></span>}
        </div>
      </section>
      <section className="card">
        <h2>Historique</h2>
        {d.events.length === 0 ? <p className="muted">Pas encore de passage.</p> : (
          <ul className="liste-ok small" data-testid="cl-historique">
            {d.events.map((e, i) => <li key={i}><strong>{EVENT[e.kind]}</strong>{e.kind === "paper_import" && ` (${e.delta} tampon${e.delta > 1 ? "s" : ""})`} · {fmt(e.created_at)}{e.reason && ` · ${e.reason}`}{e.by && ` · comptoir : ${e.by}`}</li>)}
          </ul>
        )}
      </section>
      <section className="card">
        <h2>Messages reçus</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Messages envoyés à ce client seul (les promos envoyées à tous n’apparaissent pas ici).</p>
        {d.messages.length === 0 ? <p className="muted">Aucun.</p> : (
          <ul className="liste-ok small">
            {d.messages.map((m, i) => <li key={i}><strong>{MSG[m.kind] ?? m.kind}</strong> · {fmt(m.created_at)} · {m.body}</li>)}
          </ul>
        )}
      </section>
    </>
  );
}
