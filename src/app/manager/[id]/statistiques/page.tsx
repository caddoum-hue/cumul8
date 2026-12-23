import Link from "next/link";
import { GraphiqueActivite } from "@/components/espace/GraphiqueActivite";
import { Ico } from "@/components/espace/Ico";
import { Entete, EtatVide } from "@/components/espace/ui";
import { chargerAccueil, exigerGerant } from "../espace";
import { EventsTable } from "../OwnerWidgets";

type Stats = {
  cards_created: number; first_validations: number; returning_cards: number; stamps_given: number; stamps_reversed: number;
  rewards_earned: number; rewards_redeemed: number; second_visit_cohort: number; second_visit_returned: number; second_visit_rate: number | null;
};

const parisJour = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d); // AAAA-MM-JJ


const ISO = /^\d{4}-\d{2}-\d{2}$/;


export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ du?: string; au?: string }> }) {
  const { id } = await params;
  const { du, au } = await searchParams;
  const { sb, est } = await exigerGerant(id);
  const base = `/manager/${id}/statistiques`;
  const today = parisJour(new Date()), ilya = (n: number) => parisJour(new Date(Date.now() - n * 86_400_000));
  const f = du && ISO.test(du) ? du : ilya(29);
  const t = au && ISO.test(au) ? au : today;
  const debut = est.trial_started_at ? parisJour(new Date(est.trial_started_at)) : ilya(29);
  const entete = <Entete titre="Statistiques" sous="Des passages tamponnés, à l’heure de Paris. Ces chiffres ne mesurent pas votre chiffre d’affaires." />;
  if (est.status === "draft") {
    return <>{entete}<section className="card"><EtatVide pose="dodo" titre="Pas encore de chiffres" texte="Ouvrez votre programme et scannez vos premiers clients : tout se remplit ici automatiquement." lien={`/manager/${id}`} bouton="Voir mes étapes" /></section></>;
  }
  const [{ data, error }, a, { data: events }] = await Promise.all([
    sb.rpc("owner_dashboard", { p_est: id, p_from: f, p_to: t }),
    chargerAccueil(id),
    sb.from("loyalty_events").select("id, card_id, kind, created_at, reason, reverses_event_id, cooldown_override").eq("establishment_id", id).order("id", { ascending: false }).limit(30),
  ]);
  const s = data as Stats | null;
  const annules = new Set((events ?? []).filter((e) => e.reverses_event_id).map((e) => e.reverses_event_id));
  const periodes = ([["7 jours", ilya(6)], ["30 jours", ilya(29)], ["Ce mois-ci", `${today.slice(0, 8)}01`], ["Depuis l’ouverture", debut]] as const);
  const choisie = t === today ? periodes.find(([, d]) => d === f)?.[0] : undefined;
  const tiles: [string, number, string][] = s ? [
    ["Cartes créées", s.cards_created, "Nouveaux clients, avec ou sans tampon."],
    ["Premières validations", s.first_validations, "Clients qui ont reçu leur tout premier tampon."],
    ["Cartes revenues un autre jour", s.returning_cards, "Clients revenus un autre jour que leur premier passage."],
    ["Tampons donnés", s.stamps_given, s.stamps_reversed ? `Dont ${s.stamps_reversed} annulé${s.stamps_reversed > 1 ? "s" : ""} depuis.` : "Aucun tampon annulé."],
    ["Cadeaux gagnés", s.rewards_earned, "Récompenses débloquées (hors annulations)."],
    ["Cadeaux utilisés", s.rewards_redeemed, "Récompenses remises au comptoir."],
  ] : [];
  return (
    <>
      {entete}
      <div className="g-filtre">
        <nav className="g-sous" aria-label="Période">
          {periodes.map(([l, d]) => <Link key={l} href={`${base}?du=${d}&au=${today}`} aria-current={l === choisie ? "page" : undefined}>{l}</Link>)}
        </nav>
        <details className="g-details" open={!choisie}><summary>Autres dates</summary>
          <form className="row" method="get">
            <label htmlFor="du" style={{ margin: 0 }}>Du</label><input id="du" name="du" type="date" defaultValue={f} max={today} style={{ width: "auto" }} />
            <label htmlFor="au" style={{ margin: 0 }}>au</label><input id="au" name="au" type="date" defaultValue={t} max={today} style={{ width: "auto" }} />
            <button className="btn secondaire compact">Afficher</button>
          </form>
        </details>
      </div>
      {error && <p className="alert err">Période invalide : la date de fin doit suivre la date de début, sur 2 ans au maximum.</p>}
      {s && (
        <>
          <div className="g-tuiles trois">
            {tiles.map(([label, value, def]) => (
              <div key={label} className="g-tuile">
                <div className="g-tuile-tete">{label}</div>
                <div className="g-tuile-val" data-testid={`kpi-${label}`}>{value}</div>
                <div className="g-tuile-bas"><span>{def}</span></div>
              </div>
            ))}
          </div>
          <section className="g-deuxieme">
            <div className="g-deuxieme-n">{s.second_visit_rate === null ? "Bientôt" : `${(s.second_visit_rate * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`}</div>
            <div><strong>Taux de deuxième visite à 30 jours</strong>
              <p>{s.second_visit_rate === null
                ? "Il faut au moins 30 jours de recul après un premier passage pour le calculer honnêtement."
                : `Sur ${s.second_visit_cohort} clients venus pour la première fois sur la période, avec 30 jours de recul, ${s.second_visit_returned} sont revenus un autre jour dans les 30 jours.`}</p></div>
          </section>
        </>
      )}
      {a && a.passages > 0 && <section className="card"><h2>Activité des 30 derniers jours</h2><GraphiqueActivite serie={a.serie} /></section>}
      <section className="card" id="mouvements">
        <h2>Derniers mouvements</h2>
        <p className="small muted">Une erreur en caisse ? Annulez le tampon ici : le motif est conservé, et la carte du client se corrige toute seule.</p>
        <EventsTable estId={id} events={(events ?? []).map((e) => ({ ...e, reversed: annules.has(e.id) }))} />
      </section>
      <section className="card" id="exports">
        <h2>Exporter mes données</h2>
        <p className="small muted">Fichiers CSV, à ouvrir dans Excel, Numbers ou Google Sheets.</p>
        <div className="row">
          <a className="btn secondaire" href={`/manager/${id}/export?type=cartes`}><Ico n="telecharger" size={18} />Mes cartes</a>
          <a className="btn secondaire" href={`/manager/${id}/export?type=mouvements`}><Ico n="telecharger" size={18} />Mes mouvements</a>
        </div>
      </section>
    </>
  );
}
