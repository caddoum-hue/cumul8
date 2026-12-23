"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pct } from "@/lib/crm";
import {
  ACTIVITIES, CONFIDENCE, LEVEL_CLASS, activityOf, leadActivity, mapsSearch, needsVisit, readyNow, rneLocked, scoreLead, statusLabel, STATUSES, type Lead,
} from "@/lib/prospection";
import { buildMessages, mailtoHref, messageFor, suggestedKey } from "@/lib/prospection/messages";
import { CITIES, TRADES } from "@/lib/prospection/villes";
import { findNewLeads, type DiscoverReport } from "./actions";
import { copyAndOpen, frDate, instagramUrl, isDue, isUntouched, parisDay } from "./outils";

const REPLIED = ["a_repondu", "interesse", "essai_gratuit", "carte_creee", "client_payant"];
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
type Filters = { q: string; vue: string; ville: string; cp: string; secteur: string; statut: string; evenement: string; depuis: string; confiance: string; canal: string };
const EMPTY: Filters = { q: "", vue: "", ville: "", cp: "", secteur: "", statut: "", evenement: "", depuis: "", confiance: "", canal: "" };

export function Dashboard({ leads, now }: { leads: Lead[]; now: string }) {
  const date = useMemo(() => new Date(now), [now]);
  const today = parisDay(date);
  const [f, setF] = useState<Filters>(EMPTY);
  const [sort, setSort] = useState("score");
  const [copied, setCopied] = useState("");
  const set = (k: keyof Filters) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const weekAgo = date.getTime() - 7 * 86_400_000;

  const rows = useMemo(() => leads.map((l) => ({
    l, score: scoreLead(l, date),
    text: plain([l.business_name, l.legal_name, l.trade_sign, l.address, l.postal_code, l.city, l.district, l.instagram, l.email, l.phone, l.siret, activityOf(leadActivity(l)).label].filter(Boolean).join(" ")),
  })), [leads, date]);

  const views: Record<string, { label: string; test: (l: Lead) => boolean }> = {
    pret: { label: "Prêts à contacter", test: readyNow },
    nouveaux: { label: "Nouveaux cette semaine", test: (l) => new Date(l.created_at).getTime() >= weekAgo },
    instagram: { label: "Instagram trouvés", test: (l) => Boolean(l.instagram) },
    email: { label: "Emails trouvés", test: (l) => Boolean(l.email) },
    facebook: { label: "Facebook trouvés", test: (l) => Boolean(l.facebook) },
    a_contacter: { label: "À contacter", test: isUntouched },
    contactes: { label: "Contactés", test: (l) => l.contact_count > 0 },
    reponses: { label: "Réponses", test: (l) => REPLIED.includes(l.status) },
    interesses: { label: "Intéressés", test: (l) => l.status === "interesse" },
    essais: { label: "Essais gratuits", test: (l) => ["essai_gratuit", "carte_creee"].includes(l.status) },
    clients: { label: "Clients payants", test: (l) => l.status === "client_payant" },
    relances: { label: "Relances du jour", test: (l) => isDue(l, today) },
    terrain: { label: "À visiter", test: needsVisit },
  };
  const active = rows.filter(({ l }) => !l.excluded_reason);
  const count = (v: string) => active.filter(({ l }) => views[v].test(l)).length;
  const contacted = count("contactes");
  const words = plain(f.q).split(/\s+/).filter(Boolean);

  const shown = rows.filter(({ l, text }) =>
    (f.vue === "ecartes" ? Boolean(l.excluded_reason) : !l.excluded_reason)
    && (!f.vue || f.vue === "ecartes" || views[f.vue].test(l))
    && words.every((w) => text.includes(w))
    && (!f.ville || l.city === f.ville) && (!f.cp || l.postal_code === f.cp) && (!f.secteur || leadActivity(l) === f.secteur)
    && (!f.statut || l.status === f.statut)
    && (!f.evenement || (f.evenement === "verifiee" ? l.opening_verified : l.event_type === f.evenement))
    && (!f.depuis || (l.event_on !== null && new Date(l.event_on).getTime() >= date.getTime() - Number(f.depuis) * 86_400_000))
    && (!f.confiance || (l.instagram_confidence ?? "") === f.confiance)
    && (!f.canal || (f.canal === "aucun" ? !l.instagram && !l.email && !l.facebook : Boolean(l[f.canal as "instagram" | "email" | "facebook" | "phone"])))
  ).sort((a, b) =>
    sort === "date" ? (b.l.event_on ?? "").localeCompare(a.l.event_on ?? "")
      : sort === "nom" ? a.l.business_name.localeCompare(b.l.business_name, "fr")
        : sort === "relance" ? (a.l.next_due ?? "9").localeCompare(b.l.next_due ?? "9")
          : b.score.total - a.score.total || a.l.business_name.localeCompare(b.l.business_name, "fr"));

  const distinct = (get: (l: Lead) => string | null) => [...new Set(leads.map(get).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "fr"));
  const kpi = (v: string, value?: string) => (
    <button key={v} className={`card kpi ${f.vue === v ? "actif" : ""}`} aria-pressed={f.vue === v} onClick={() => setF((x) => ({ ...x, vue: x.vue === v ? "" : v }))}>
      <span className="val">{value ?? count(v)}</span><span className="small">{views[v].label}</span>
    </button>
  );

  return (
    <>
      <div className="entete">
        <h1>Prospection</h1>
        <div className="row">
          <Link className="btn accent" href="/sales/prospection/session">Commencer ma session</Link>
        </div>
      </div>
      <Finder />
      <div className="kpis" aria-label="Indicateurs">
        <button className={`card kpi ${f.vue === "" ? "actif" : ""}`} aria-pressed={f.vue === ""} onClick={() => setF((x) => ({ ...x, vue: "" }))}><span className="val" data-testid="total">{active.length}</span><span className="small">Total des prospects</span></button>
        {["pret", "nouveaux", "instagram", "email", "facebook", "a_contacter", "contactes", "reponses", "interesses", "essais", "clients", "relances", "terrain"].map((v) => kpi(v))}
        <div className="card kpi" title="Clients payants sur commerces contactés"><span className="val">{pct(count("clients"), contacted)}</span><span className="small">Taux de conversion</span></div>
      </div>

      <div className="card filtres">
        <div className="large"><label htmlFor="p-q">Rechercher</label><input id="p-q" type="search" value={f.q} onChange={set("q")} placeholder="Nom, rue, SIRET, @compte…" autoComplete="off" /></div>
        <Select id="p-vue" label="Vue" value={f.vue} onChange={set("vue")} options={[["", "Tous"], ...Object.entries(views).map(([k, v]) => [k, v.label] as [string, string]), ["ecartes", "Écartés"]]} />
        <Select id="p-ville" label="Ville" value={f.ville} onChange={set("ville")} options={[["", "Toutes"], ...distinct((l) => l.city).map((v) => [v, v] as [string, string])]} />
        <Select id="p-cp" label="Code postal" value={f.cp} onChange={set("cp")} options={[["", "Tous"], ...distinct((l) => l.postal_code).map((v) => [v, v] as [string, string])]} />
        <Select id="p-sec" label="Secteur" value={f.secteur} onChange={set("secteur")} options={[["", "Tous"], ...distinct(leadActivity).map((v) => [v, ACTIVITIES[v]?.label ?? v] as [string, string])]} />
        <Select id="p-ev" label="Ouverture ou reprise" value={f.evenement} onChange={set("evenement")} options={[["", "Toutes"], ["ouverture", "Ouverture (registre)"], ["reprise", "Reprise (registre)"], ["verifiee", "Ouverture vérifiée"]]} />
        <Select id="p-dep" label="Date" value={f.depuis} onChange={set("depuis")} options={[["", "Toutes"], ["7", "7 derniers jours"], ["30", "30 derniers jours"], ["60", "60 derniers jours"], ["90", "90 derniers jours"]]} />
        <Select id="p-can" label="Contact disponible" value={f.canal} onChange={set("canal")} options={[["", "Peu importe"], ["instagram", "Instagram"], ["email", "Email"], ["facebook", "Facebook"], ["phone", "Téléphone"], ["aucun", "Aucun en ligne"]]} />
        <Select id="p-conf" label="Confiance Instagram" value={f.confiance} onChange={set("confiance")} options={[["", "Toutes"], ...Object.entries(CONFIDENCE).map(([k, c]) => [k, `${c.icon} ${c.label}`] as [string, string])]} />
        <Select id="p-st" label="Statut" value={f.statut} onChange={set("statut")} options={[["", "Tous"], ...STATUSES.map(([k, l]) => [k, l] as [string, string])]} />
        <Select id="p-tri" label="Trier par" value={sort} onChange={(e) => setSort(e.target.value)} options={[["score", "Priorité"], ["date", "Date"], ["relance", "Prochaine relance"], ["nom", "Nom"]]} />
        <div><button className="btn secondaire compact" onClick={() => setF(EMPTY)}>Effacer les filtres</button></div>
      </div>

      <p className="small muted" role="status">{shown.length} commerce{shown.length > 1 ? "s" : ""}{copied && ` · ${copied}`}</p>
      {leads.length === 0 ? <p className="card">Aucun prospect pour le moment. <Link href="/sales/prospection/import">Importer les fiches préparées</Link> ou lancez une recherche ci-dessus.</p> : (
        <div className="table-scroll"><table className="prosp-table">
          <thead><tr>{["Priorité", "Nom", "Secteur", "Ville", "Date", "Événement", "Instagram", "Email", "Facebook", "Plan", "Statut", "Dernier contact", "Relance", "Actions"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{shown.map(({ l, score }) => {
            const blocked = rneLocked(l) || Boolean(l.opposed_at);
            const conf = l.instagram_confidence && CONFIDENCE[l.instagram_confidence];
            const key = suggestedKey(l.contact_count, "email");
            return (
              <tr key={l.id}>
                <td data-l="Priorité"><span className={`pot ${LEVEL_CLASS[score.level]}`} title={score.lines.map((x) => `${x.label} : ${x.points}/${x.max}`).join("\n")}>{score.total}</span></td>
                <td data-l="Nom" className="nom"><Link href={`/sales/prospection/${l.id}`}>{l.business_name}</Link>{rneLocked(l) && !l.opposed_at && <small className="refus">Refus au registre</small>}<small className="muted bloc">{l.address}</small></td>
                <td data-l="Secteur">{activityOf(leadActivity(l)).label}</td>
                <td data-l="Ville">{l.city}<small className="muted bloc">{l.postal_code}</small></td>
                <td data-l="Date">{frDate(l.event_on) || "–"}</td>
                <td data-l="Événement">{l.event_type === "ouverture" ? "Ouverture" : l.event_type === "reprise" ? "Reprise" : "–"}{l.opening_verified && <small className="verif bloc">Ouverture vérifiée</small>}</td>
                <td data-l="Instagram">{conf && <span title={conf.label} aria-label={conf.label}>{conf.icon} </span>}{l.instagram ? <a href={instagramUrl(l.instagram)} target="_blank" rel="noopener noreferrer">@{l.instagram}</a> : "–"}</td>
                <td data-l="Email" className="casse">{l.email ?? "–"}</td>
                <td data-l="Facebook">{l.facebook ? <a href={l.facebook} target="_blank" rel="noopener noreferrer">Page</a> : "–"}</td>
                <td data-l="Plan"><a href={mapsSearch(l)} target="_blank" rel="noopener noreferrer">Maps</a></td>
                <td data-l="Statut"><span className="tag">{statusLabel(l.status)}</span></td>
                <td data-l="Dernier contact">{frDate(l.last_contact_at) || "–"}</td>
                <td data-l="Relance"><span className={isDue(l, today) ? "retard" : ""}>{frDate(l.next_due) || "–"}</span></td>
                <td data-l="Actions" className="act">
                  <Link className="btn compact-btn" href={`/sales/prospection/${l.id}`}>Fiche</Link>
                  {l.instagram && !blocked && <button className="btn secondaire compact-btn" aria-label={`Copier le DM et ouvrir Instagram : ${l.business_name}`} onClick={async () => { const ok = await copyAndOpen(messageFor(l, suggestedKey(l.contact_count, "dm"), date), instagramUrl(l.instagram!)); setCopied(ok ? `Message copié pour ${l.business_name}` : "Copie refusée par le navigateur"); }}>DM</button>}
                  {l.email && !blocked && <a className="btn secondaire compact-btn" aria-label={`Préparer l’email : ${l.business_name}`} href={mailtoHref(l.email, l.messages.email_objet ?? buildMessages(l, date).email_objet, messageFor(l, key, date))}>Email</a>}
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </>
  );
}

function Select({ id, label, options, ...p }: { id: string; label: string; value: string; onChange: (e: { target: { value: string } }) => void; options: [string, string][] }) {
  return <div><label htmlFor={id}>{label}</label><select id={id} {...p}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
}

function Finder() {
  const [pending, start] = useTransition();
  const [city, setCity] = useState("toulouse");
  const [trade, setTrade] = useState("restauration");
  const [days, setDays] = useState("15");
  const [report, setReport] = useState<DiscoverReport | null>(null);
  const [err, setErr] = useState("");
  const router = useRouter();
  const n = (s: string) => report?.results.filter((r) => r.status === s).length ?? 0;
  return (
    <details className="card finder">
      <summary>Rechercher les nouveaux commerces</summary>
      <p className="small muted">Interroge les annonces légales (BODACC) puis Sirene, deux services publics gratuits. Les fiches déjà connues gardent leurs notes, leur statut et leur historique. Instagram et email restent à chercher pour chaque nouveau commerce.</p>
      <div className="ligne">
        <div><label htmlFor="n-v">Ville</label><select id="n-v" value={city} onChange={(e) => setCity(e.target.value)}>{CITIES.map((c) => <option key={c.key} value={c.key} disabled={!c.active}>{c.label}{c.active ? "" : " (bientôt)"}</option>)}</select></div>
        <div><label htmlFor="n-m">Métier</label><select id="n-m" value={trade} onChange={(e) => setTrade(e.target.value)}>{TRADES.map((t) => <option key={t.key} value={t.key} disabled={!t.active}>{t.label}{t.active ? "" : " (bientôt)"}</option>)}</select></div>
        <div><label htmlFor="n-d">Période</label><select id="n-d" value={days} onChange={(e) => setDays(e.target.value)}>{[7, 15, 30, 60, 90].map((d) => <option key={d} value={d}>{d} derniers jours</option>)}</select></div>
        <button className="btn compact" disabled={pending} onClick={() => start(async () => {
          setErr(""); setReport(null);
          try {
            const r = await findNewLeads(city, trade, Number(days));
            if (r.ok) { setReport(r.data); router.refresh(); } else setErr(r.error);
          } catch { setErr("La recherche a pris trop de temps. Réessayez sur une période plus courte."); }
        })}>{pending ? "Recherche en cours, jusqu’à une minute…" : "Rechercher les nouveaux commerces"}</button>
      </div>
      <div role="status" aria-live="polite">
        {err && <p className="alert err">{err}</p>}
        {report && <div className="alert ok">
          <strong>{report.inserted} nouveau{report.inserted > 1 ? "x" : ""} commerce{report.inserted > 1 ? "s" : ""}</strong>, {n("known")} déjà connu{n("known") > 1 ? "s" : ""}, {n("opposed")} opposé{n("opposed") > 1 ? "s" : ""} laissé{n("opposed") > 1 ? "s" : ""} de côté.
          <span className="bloc small">{report.notices} entreprises annoncées depuis le {frDate(report.since)}, {report.ignored} écartées (autre métier, livreurs, sans enseigne identifiable){report.failed > 0 && `, ${report.failed} non lues à cause du service public`}{report.truncated && ". Période trop longue : seules les plus récentes ont été lues"}.</span>
          {report.inserted > 0 && <ul>{report.results.filter((r) => r.status === "new").map((r) => <li key={r.id}><Link href={`/sales/prospection/${r.id}`}>{r.name}</Link></li>)}</ul>}
        </div>}
      </div>
    </details>
  );
}
