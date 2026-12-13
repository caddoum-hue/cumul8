import { supabaseServer } from "@/lib/supabase/server";

type Stats = {
  cards_created: number; first_validations: number; returning_cards: number; stamps_given: number; stamps_reversed: number;
  rewards_earned: number; rewards_redeemed: number; second_visit_cohort: number; second_visit_returned: number; second_visit_rate: number | null;
};

function parisToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()); // AAAA-MM-JJ
}

export function defaultPeriod() {
  const today = parisToday();
  return { from: `${today.slice(0, 8)}01`, to: today };
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function Dashboard({ estId, from, to }: { estId: string; from?: string; to?: string }) {
  const def = defaultPeriod();
  const f = from && ISO.test(from) ? from : def.from;
  const t = to && ISO.test(to) ? to : def.to;
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("owner_dashboard", { p_est: estId, p_from: f, p_to: t });
  const s = data as Stats | null;
  const tiles: [string, string | number, string][] = s ? [
    ["Cartes créées", s.cards_created, "Cartes ouvertes par des clients sur la période (avec ou sans tampon)."],
    ["Premières validations", s.first_validations, "Cartes dont le tout premier tampon a été donné sur la période."],
    ["Cartes revenues un autre jour", s.returning_cards, "Cartes tamponnées sur la période un autre jour que leur premier passage."],
    ["Tampons donnés", s.stamps_given, `Tampons ajoutés sur la période${s.stamps_reversed ? ` (dont ${s.stamps_reversed} annulés depuis)` : ""}.`],
    ["Cadeaux gagnés", s.rewards_earned, "Cadeaux débloqués sur la période (hors cadeaux annulés)."],
    ["Cadeaux utilisés", s.rewards_redeemed, "Cadeaux remis au comptoir sur la période."],
  ] : [];
  return (
    <section className="card">
      <h2>Tableau de bord</h2>
      <form className="row" method="get">
        <label htmlFor="du" style={{ margin: 0 }}>Du</label>
        <input id="du" name="du" type="date" defaultValue={f} style={{ width: "auto" }} />
        <label htmlFor="au" style={{ margin: 0 }}>au</label>
        <input id="au" name="au" type="date" defaultValue={t} style={{ width: "auto" }} />
        <button className="btn secondaire compact">Afficher</button>
      </form>
      {error && <p className="alert err">Période invalide.</p>}
      {s && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10, marginTop: 12 }}>
            {tiles.map(([label, value, def]) => (
              <div key={label} className="kpi">
                <div className="small" style={{ fontWeight: 650 }}>{label}</div>
                <div className="val" data-testid={`kpi-${label}`}>{value}</div>
                <div className="small muted">{def}</div>
              </div>
            ))}
          </div>
          <div className="kpi" style={{ marginTop: 10, background: "var(--encre)", color: "#F5EEE6", borderColor: "var(--encre)" }}>
            <div className="small" style={{ fontWeight: 650 }}>Taux de deuxième visite à 30 jours</div>
            <div className="val" style={{ color: "var(--tomate)" }}>
              {s.second_visit_rate === null ? "Recul insuffisant" : `${(s.second_visit_rate * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`}
            </div>
            <div className="small" style={{ color: "#BFB2A6" }}>
              Parmi les cartes dont le premier passage a eu lieu sur la période et qui ont au moins 30 jours de recul
              ({s.second_visit_cohort}), part de celles revenues un autre jour dans les 30 jours ({s.second_visit_returned}).
              Dates à l’heure de Paris. Ces chiffres comptent des passages tamponnés, pas des ventes : ils ne mesurent pas le chiffre d’affaires.
            </div>
          </div>
        </>
      )}
      <p className="row small" style={{ marginTop: 10 }}>
        <a href={`/manager/${estId}/export?type=cartes`}>Exporter les cartes (CSV)</a>
        <a href={`/manager/${estId}/export?type=mouvements`}>Exporter les mouvements (CSV)</a>
      </p>
    </section>
  );
}
