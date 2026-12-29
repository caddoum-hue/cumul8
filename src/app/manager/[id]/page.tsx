import Link from "next/link";
import { redirect } from "next/navigation";
import { Pass } from "@/components/Pass";
import { Mascotte } from "@/components/Logo";
import { AnciennesAncres } from "@/components/espace/AnciennesAncres";
import { Demarrage } from "@/components/espace/Demarrage";
import { GraphiqueActivite } from "@/components/espace/GraphiqueActivite";
import { Ico, type NomIco } from "@/components/espace/Ico";
import { Entete, EtatVide, Tuile } from "@/components/espace/ui";
import { resolveDesign } from "@/lib/carte/design";
import { bonneNouvelle, demarrageTermine, etapesDemarrage } from "@/lib/demarrage";
import type { DesignData } from "./carte/page";
import { Aujourdhui } from "./Aujourdhui";
import { chargerAccueil, exigerGerant, joursDepuis } from "./espace";

const EVT: Record<string, { label: string; ico: NomIco }> = {
  stamp: { label: "Tampon ajouté", ico: "tampon" }, stamp_reversal: { label: "Tampon annulé", ico: "retour" }, reward_redeemed: { label: "Récompense remise", ico: "cadeau" },
  paper_import: { label: "Carte papier reprise", ico: "tampon" }, paper_import_reversal: { label: "Reprise papier annulée", ico: "retour" },
};
const quand = (iso: string) => {
  const j = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);
  const d = new Date(iso), h = d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
  if (j(d) === j(new Date())) return h;
  return `${j(d) === j(new Date(Date.now() - 86_400_000)) ? "Hier" : d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short" })}, ${h}`;
};
/** Évolution sur 7 jours. Rien tant que le programme n'a pas 14 jours : la comparaison serait fausse. */
const tendance = (n: number, avant: number, comparable: boolean) => {
  if (!comparable) return null;
  const e = n - avant;
  return { sens: e > 0 ? "haut" as const : e < 0 ? "bas" as const : "egal" as const, texte: e === 0 ? "comme la semaine d’avant" : `${Math.abs(e)} ${e > 0 ? "de plus" : "de moins"} que la semaine d’avant` };
};

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ abonnement?: string; du?: string; au?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const base = `/manager/${id}`;
  if (sp.abonnement === "retour") redirect(`${base}/abonnement?retour=1`); // sessions de paiement ouvertes avant la refonte
  if (sp.du || sp.au) redirect(`${base}/statistiques?${new URLSearchParams({ ...(sp.du ? { du: sp.du } : {}), ...(sp.au ? { au: sp.au } : {}) })}`);
  const { sb, est, prenom } = await exigerGerant(id);

  const [{ data: program }, { data: designData }, { data: events }, a] = await Promise.all([
    sb.from("programs").select("*").eq("establishment_id", id).eq("is_current", true).single(),
    sb.rpc("card_design_get", { p_est: id }),
    sb.from("loyalty_events").select("id, card_id, kind, created_at").eq("establishment_id", id).order("id", { ascending: false }).limit(6),
    chargerAccueil(id),
  ]);
  const design = designData as DesignData | null;
  const seuil = program?.threshold ?? 8, cadeau = program?.reward_label ?? "votre cadeau";
  const demarrage = { status: est.status, designVersion: est.design_version ?? 1, cartes: a?.clients ?? 0, tampons: a?.passages ?? 0, kit: Boolean(a?.kit_at), recompense: `${seuil} tampons = ${cadeau}` };
  const nouvelle = bonneNouvelle(a);
  const actif = est.status !== "draft";
  const comparable = joursDepuis(est.trial_started_at) >= 14;

  return (
    <>
      <AnciennesAncres base={base} />
      <Entete titre={prenom ? `Bonjour ${prenom}` : est.name} sous={new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" })}>
        <Link className="btn g-scan-btn masque-tel" href={`${base}/scan`}><Ico n="scanner" stroke={2} />Scanner une carte</Link>
      </Entete>

      {/* Sans les chiffres, on ne sait pas quelles étapes sont faites : mieux vaut ne rien afficher. */}
      {(a || !actif) && est.status !== "disabled" && !demarrageTermine(demarrage) && <Demarrage estId={id} etapes={etapesDemarrage(id, demarrage)} />}

      {nouvelle && (
        <section className="g-nouvelle" data-testid="bonne-nouvelle">
          <Mascotte pose="fete" size={72} />
          <div><strong>{nouvelle.titre}</strong><p>{nouvelle.texte}</p></div>
        </section>
      )}

      {actif && !a && <p className="alert info">Vos statistiques ne s’affichent pas pour le moment. Le scanner et vos cartes fonctionnent normalement. Rechargez la page dans un instant.</p>}
      {actif && a && (
        <div className="g-tuiles">
          <Tuile ico="clients" label="Clients fidélisés" valeur={a.clients} testId="kpi-clients" detail={a.clients ? `${a.clients_7j} nouveau${a.clients_7j > 1 ? "x" : ""} en 7 jours` : "Votre premier client arrive bientôt"} />
          <Tuile ico="tampon" label="Passages, 7 derniers jours" valeur={a.passages_7j} testId="kpi-passages" tendance={tendance(a.passages_7j, a.passages_7j_avant, comparable)} detail={comparable ? undefined : `${a.passages} depuis l’ouverture`} />
          <Tuile ico="retour" label="Clients revenus" valeur={a.revenus} testId="kpi-revenus" detail={a.clients ? `${Math.round((a.revenus / a.clients) * 100)} % de vos clients, au moins 2 jours différents` : "Venus au moins 2 jours différents"} />
          <Tuile ico="cadeau" label="Récompenses remises" valeur={a.cadeaux_remis} testId="kpi-cadeaux" detail={a.cadeaux_attente ? <Link href={`${base}/recompenses`}>{a.cadeaux_attente} en attente</Link> : "Aucune en attente"} />
        </div>
      )}

      <div className="g-deux">
        <div className="g-pile">
          {actif && <Aujourdhui estId={id} />}
          {actif && a && (
            <section className="card">
              <div className="g-titre-l"><h2>Activité des 30 derniers jours</h2><Link href={`${base}/statistiques`}>Statistiques</Link></div>
              {a.passages > 0
                ? <GraphiqueActivite serie={a.serie} />
                : <EtatVide pose="dodo" titre="Votre activité s’affichera ici" texte="Chaque passage scanné en caisse ajoute une barre à ce graphique." lien={`${base}/scan`} bouton="Ouvrir le scanner" />}
            </section>
          )}
          {actif && (events ?? []).length > 0 && (
            <section className="card">
              <div className="g-titre-l"><h2>Dernières opérations</h2><Link href={`${base}/statistiques#mouvements`}>Tout voir</Link></div>
              <ul className="g-ops" data-testid="dernieres-operations">
                {events!.map((e) => (
                  <li key={e.id}>
                    <span className={`g-pic ${e.kind}`}><Ico n={EVT[e.kind]?.ico ?? "tampon"} size={18} /></span>
                    <Link href={`${base}/clients/${e.card_id}`}><b>{EVT[e.kind]?.label ?? e.kind}</b><small>Carte {e.card_id.replace(/-/g, "").slice(0, 6).toUpperCase()}</small></Link>
                    <time>{quand(e.created_at)}</time>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="g-pile">
          <section className="card g-carte-apercu">
            <div className="g-titre-l"><h2>Votre carte</h2><Link href={`${base}/carte`} data-testid="personnaliser">Personnaliser ma carte</Link></div>
            <Pass name={est.name} color={est.brand_color} sector={est.sector} count={Math.min(3, seuil - 1)} threshold={seuil} reward={cadeau} animate={false} design={design ? resolveDesign(design) : undefined} />
            <p className="small muted">Exemple d’une carte avec {Math.min(3, seuil - 1)} tampons.{actif && <> <Link href={`/e/${est.slug}`} target="_blank">Voir la page de vos clients</Link></>}</p>
          </section>
          <nav className="g-raccourcis" aria-label="Raccourcis">
            {([["/affiche", "affiche", "Imprimer mon QR code"], ["/campagnes", "campagnes", "Écrire à mes clients"], ["/clients", "clients", "Voir mes clients"], ["/equipe", "equipe", "Ajouter un employé"]] as const).map(([h, i, t]) => (
              <Link key={h} href={base + h}><span className="g-pic"><Ico n={i} size={18} /></span>{t}<Ico n="chevron" size={16} /></Link>
            ))}
          </nav>
        </div>
      </div>
    </>
  );
}
