import Link from "next/link";
import { Ico } from "@/components/espace/Ico";
import { Entete, EtatVide, SousOnglets } from "@/components/espace/ui";
import { exigerGerant } from "../espace";

const fmt = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" });
const depuis = (iso: string) => { const j = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000); return j <= 0 ? "aujourd’hui" : j === 1 ? "hier" : `il y a ${j} jours`; };

/** Récompenses : la règle en cours, ce qui attend d'être récupéré et ce qui a été remis. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ vue?: string }> }) {
  const { id } = await params;
  const remises = (await searchParams).vue === "remises";
  const base = `/manager/${id}`;
  const { sb } = await exigerGerant(id);
  const compte = (st: string) => sb.from("rewards").select("id", { count: "exact", head: true }).eq("establishment_id", id).eq("status", st);
  const [{ data: p }, attente, faites, { data: liste }] = await Promise.all([
    sb.from("programs").select("eligible_purchase, threshold, reward_label, conditions").eq("establishment_id", id).eq("is_current", true).maybeSingle(),
    compte("available"), compte("redeemed"),
    sb.from("rewards").select("id, card_id, reward_label, created_at, redeemed_at").eq("establishment_id", id).eq("status", remises ? "redeemed" : "available")
      .order(remises ? "redeemed_at" : "created_at", { ascending: !remises }).limit(50),
  ]);
  const n = { attente: attente.count ?? 0, faites: faites.count ?? 0 };
  const rows = liste ?? [];
  return (
    <>
      <Entete titre="Récompenses" sous="Ce que vos habitués gagnent, et ce qu’ils n’ont pas encore récupéré.">
        <Link className="btn secondaire" href={`${base}/carte#programme`}><Ico n="crayon" size={18} />Modifier la récompense</Link>
      </Entete>
      {p && (
        <section className="g-regle">
          <span className="g-pic"><Ico n="cadeau" size={26} /></span>
          <div><small>Votre règle</small><strong>{p.threshold} tampons = {p.reward_label}</strong><p>1 tampon pour : {p.eligible_purchase}.{p.conditions && ` ${p.conditions}`}</p></div>
        </section>
      )}
      <SousOnglets label="Récompenses" items={[
        { href: `${base}/recompenses`, label: `À récupérer (${n.attente})`, actif: !remises }, { href: `${base}/recompenses?vue=remises`, label: `Remises (${n.faites})`, actif: remises },
      ]} />
      <section className="card">
        {rows.length === 0 ? (
          remises
            ? <EtatVide pose="dodo" titre="Aucune récompense remise pour l’instant" texte="Quand un client a rempli sa carte, scannez-la et touchez « Remettre le cadeau »." />
            : <EtatVide pose="fete" titre="Rien en attente" texte={n.faites > 0 ? "Tous vos clients ont récupéré leur récompense." : `La première récompense apparaîtra ici dès qu’un client aura ${p?.threshold ?? 8} tampons.`} />
        ) : (
          <ul className="g-ops">
            {rows.map((r) => (
              <li key={r.id}>
                <span className="g-pic reward_redeemed"><Ico n="cadeau" size={18} /></span>
                <Link href={`${base}/clients/${r.card_id}`}><b>{r.reward_label}</b><small>Carte {r.card_id.replace(/-/g, "").slice(0, 6).toUpperCase()}, gagnée {depuis(r.created_at)}</small></Link>
                {remises ? <time>Remise le {fmt(r.redeemed_at!)}</time> : Date.now() - Date.parse(r.created_at) > 7 * 86_400_000 ? <span className="tag accent">Plus de 7 jours</span> : null}
              </li>
            ))}
          </ul>
        )}
        {rows.length === 50 && <p className="small muted">Les 50 premières sont affichées. La liste complète est dans l’export des <Link href={`${base}/statistiques#exports`}>statistiques</Link>.</p>}
      </section>
      {!remises && n.attente > 0 && <p className="small muted">Un rappel automatique peut prévenir ces clients : réglez-le dans <Link href={`${base}/campagnes?onglet=automatiques`}>Campagnes, onglet Automatiques</Link>.</p>}
    </>
  );
}
