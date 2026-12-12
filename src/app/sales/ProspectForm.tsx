"use client";
import { FormAction } from "@/components/FormAction";
import { saveProspect } from "./actions";
import { STAGES } from "./stages";

export type Prospect = {
  id: string; business_name: string; sector: string | null; city: string | null; contact_name: string | null; contact: string | null;
  source: string; do_not_contact: boolean; stage: string; notes: string | null; next_action: string | null; next_action_on: string | null;
  attribution_locked_at: string | null;
};


export function ProspectForm({ p, isAdmin }: { p?: Prospect; isAdmin: boolean }) {
  const f = (id: string) => `${p?.id ?? "new"}-${id}`;
  return (
    <FormAction action={saveProspect} submit={p ? "Enregistrer" : "Ajouter le prospect"} className="">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "0 14px" }}>
        <div><label htmlFor={f("b")}>Établissement</label><input id={f("b")} name="business" defaultValue={p?.business_name} required maxLength={120} /></div>
        <div><label htmlFor={f("s")}>Secteur</label><input id={f("s")} name="sector" defaultValue={p?.sector ?? ""} maxLength={40} /></div>
        <div><label htmlFor={f("c")}>Ville</label><input id={f("c")} name="city" defaultValue={p?.city ?? "Toulouse"} maxLength={80} /></div>
        <div><label htmlFor={f("n")}>Contact (nom)</label><input id={f("n")} name="contact_name" defaultValue={p?.contact_name ?? ""} maxLength={80} /></div>
        <div><label htmlFor={f("t")}>Coordonnées professionnelles</label><input id={f("t")} name="contact" defaultValue={p?.contact ?? ""} maxLength={120} /></div>
        <div><label htmlFor={f("o")}>Source</label>
          <select id={f("o")} name="source" defaultValue={p?.source ?? "terrain"}>
            <option value="terrain">Terrain</option><option value="site">Site</option><option value="recommandation">Recommandation</option><option value="autre">Autre</option>
          </select></div>
        <div><label htmlFor={f("g")}>Étape</label>
          <select id={f("g")} name="stage" defaultValue={p?.stage ?? "a_contacter"}>
            {STAGES.filter(([k]) => isAdmin || k !== "payant_verifie" || p?.stage === k).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></div>
        <div><label htmlFor={f("a")}>Prochaine action</label><input id={f("a")} name="next_action" defaultValue={p?.next_action ?? ""} maxLength={200} /></div>
        <div><label htmlFor={f("d")}>Date</label><input id={f("d")} name="next_action_on" type="date" defaultValue={p?.next_action_on ?? ""} /></div>
      </div>
      <label htmlFor={f("x")}>Notes</label>
      <textarea id={f("x")} name="notes" rows={2} defaultValue={p?.notes ?? ""} maxLength={2000} />
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 400 }}>
        <input type="checkbox" name="do_not_contact" defaultChecked={p?.do_not_contact} style={{ width: "auto" }} /> Refus d’être recontacté (les coordonnées seront effacées)
      </label>
      {p?.attribution_locked_at && <p className="small muted">Attribution verrouillée depuis le passage en pilote. Tout changement passe par Admin.</p>}
    </FormAction>
  );
}
