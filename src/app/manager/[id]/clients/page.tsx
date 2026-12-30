import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { Entete, EtatVide } from "@/components/espace/ui";
import { GROUPS } from "../groupes";

export const metadata: Metadata = { title: "Clients", robots: { index: false, follow: false } };

type Row = {
  card_id: string; card_ref: string; first_name?: string | null; created_at: string; last_stamp_at: string | null; stamp_balance: number; threshold: number;
  visits_30d: number; stamps_total: number; rewards_available: number; rewards_redeemed: number; wallet: boolean;
};
type Data = { groups: Record<string, number>; total: number; rows: Row[] };

const PAGE = 15;
const depuis = (iso: string) => {
  const j = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return j <= 0 ? "aujourd’hui" : j === 1 ? "hier" : `il y a ${j} jours`;
};

/** Espace Clients : les cartes de l'établissement, avec le prénom si le client l'a donné (facultatif). Jamais l'anniversaire. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ groupe?: string; page?: string }> }) {
  const { id } = await params;
  const { groupe, page } = await searchParams;
  const { sb, user } = await currentUser();
  if (!user) redirect("/connexion");
  const g = GROUPS.some((x) => x.key === groupe) ? groupe! : "all";
  const n = Math.max(0, Number.parseInt(page ?? "0", 10) || 0);
  const { data, error } = await sb.rpc("owner_clients", { p_est: id, p_group: g, p_offset: n * PAGE, p_limit: PAGE });
  if (error) { if (/forbidden/.test(error.message)) redirect(`/manager/${id}/scan`); notFound(); }
  const d = data as Data;
  const help = GROUPS.find((x) => x.key === g)?.help.replace("ajoutées à un Wallet", "");
  return (
    <>
      <Entete titre="Mes clients" sous="Chaque carte est un client. Vous voyez ses passages, ses tampons, ses récompenses, et son prénom et ses coordonnées s’il a choisi de les donner." />
      <section className="card">
        <nav className="cl-filtres" aria-label="Groupes de clients">
          {GROUPS.map((x) => (
            <Link key={x.key} href={`/manager/${id}/clients${x.key === "all" ? "" : `?groupe=${x.key}`}`} aria-current={x.key === g ? "page" : undefined}>
              {x.label}<span data-testid={`cl-groupe-${x.key}`}>{d.groups[x.key] ?? 0}</span>
            </Link>
          ))}
        </nav>
        <p className="small muted" style={{ marginTop: 0 }}>{g === "all" ? "Toutes les cartes" : help}. Les plus récemment venus en premier.</p>
        {d.rows.length === 0 ? (g === "all"
          ? <EtatVide titre="Votre premier client n’est pas loin" texte="Posez l’affiche près de la caisse et proposez la carte à chaque passage : elle s’ouvre en quelques secondes, sans appli." lien={`/manager/${id}/affiche`} bouton="Voir mon affiche" />
          : <EtatVide pose="dodo" titre="Personne dans ce groupe pour l’instant" texte="Les clients y entrent et en sortent tout seuls, selon leurs passages." />) : (
          <ul className="cl-liste" data-testid="cl-liste">
            {d.rows.map((r) => (
              <li key={r.card_id}>
                <Link href={`/manager/${id}/clients/${r.card_id}`}>
                  <span className="cl-nom">{r.first_name && <strong>{r.first_name}</strong>}<span className="cl-ref">{r.card_ref}</span></span>
                  <span className="small">
                    {r.last_stamp_at ? `Venu ${depuis(r.last_stamp_at)}` : `Carte créée ${depuis(r.created_at)}, pas encore de tampon`}
                    {r.visits_30d > 0 && ` · ${r.visits_30d} passage${r.visits_30d > 1 ? "s" : ""} en 30 j`}
                    {r.rewards_available > 0 && <strong> · {r.rewards_available} cadeau{r.rewards_available > 1 ? "x" : ""} à récupérer</strong>}
                  </span>
                  <span className="small" style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <strong>{r.stamp_balance}/{r.threshold}</strong>{r.wallet && <span className="muted"> · Wallet</span>}
                  </span>
                  <span className="cl-prog" aria-hidden><i style={{ width: `${Math.round((r.stamp_balance / r.threshold) * 100)}%` }} /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {d.total > PAGE && (
          <div className="row" style={{ justifyContent: "space-between", marginTop: 14 }}>
            {n > 0 ? <Link className="btn secondaire compact" href={`?${new URLSearchParams({ ...(g !== "all" ? { groupe: g } : {}), page: String(n - 1) })}`}>Précédents</Link> : <span />}
            <span className="small muted">{n * PAGE + 1}–{Math.min((n + 1) * PAGE, d.total)} sur {d.total}</span>
            {(n + 1) * PAGE < d.total ? <Link className="btn secondaire compact" href={`?${new URLSearchParams({ ...(g !== "all" ? { groupe: g } : {}), page: String(n + 1) })}`}>Suivants</Link> : <span />}
          </div>
        )}
      </section>
    </>
  );
}
