import { CHANNELS, SECTORS, STAGES } from "@/lib/crm";
import type { Filters } from "./filters";

/** Barre de filtres (formulaire GET : l'URL se partage et se garde en favori). */
export function FilterBar({ f, action, districts, routes, cities, isAdmin, sales }: {
  f: Filters; action: string; districts: string[]; routes: string[]; cities: string[]; isAdmin: boolean; sales?: { user_id: string; email: string }[];
}) {
  return (
    <form method="get" action={action} className="card filtres" role="search">
      <div><label htmlFor="f-q">Recherche</label><input id="f-q" name="q" defaultValue={f.q} placeholder="Nom, adresse, note" /></div>
      <div><label htmlFor="f-s">Métier</label>
        <select id="f-s" name="secteur" defaultValue={f.secteur ?? ""}><option value="">Tous</option>{SECTORS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div><label htmlFor="f-qu">Quartier</label>
        <select id="f-qu" name="quartier" defaultValue={f.quartier ?? ""}><option value="">Tous</option>{districts.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
      <div><label htmlFor="f-v">Ville</label>
        <select id="f-v" name="ville" defaultValue={f.ville ?? ""}><option value="">Toutes</option>{cities.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
      <div><label htmlFor="f-t">Tournée</label>
        <select id="f-t" name="tournee" defaultValue={f.tournee ?? ""}><option value="">Toutes</option>{routes.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
      <div><label htmlFor="f-st">Statut</label>
        <select id="f-st" name="statut" defaultValue={f.statut ?? ""}><option value="">Tous</option><option value="ouverts">En cours (hors perdus)</option>{STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div><label htmlFor="f-p">Potentiel</label>
        <select id="f-p" name="potentiel" defaultValue={f.potentiel ?? ""}><option value="">Tous</option><option>A</option><option>B</option><option>C</option></select></div>
      <div><label htmlFor="f-c">Canal</label>
        <select id="f-c" name="canal" defaultValue={f.canal ?? ""}><option value="">Tous</option>{CHANNELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      {isAdmin && <div><label htmlFor="f-co">Commercial</label>
        <select id="f-co" name="commercial" defaultValue={f.commercial ?? "moi"}><option value="moi">Mes dossiers</option><option value="tous">Tous</option>
          {(sales ?? []).map((s) => <option key={s.user_id} value={s.user_id}>{s.email}</option>)}</select></div>}
      <div className="row"><button className="btn compact-btn">Filtrer</button><a href={action} className="small">Effacer</a></div>
    </form>
  );
}
