"use client";
import { FormAction } from "@/components/FormAction";
import { CHANNELS, LOST_REASONS, MEASURED_STAGES, SECTORS, STAGES, type Prospect } from "@/lib/crm";
import { saveProspect } from "./actions";

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return <div><label htmlFor={id}>{label}</label>{children}</div>;
}

/** Fiche prospect complète. Coordonnées : professionnelles et publiques uniquement. */
export function ProspectForm({ p, isAdmin, establishments }: { p?: Prospect; isAdmin: boolean; establishments?: { id: string; name: string; city: string | null }[] }) {
  const f = (k: string) => `${p?.id ?? "new"}-${k}`;
  const v = (k: keyof Prospect) => (p?.[k] ?? "") as string;
  const opposed = Boolean(p?.opposed_at);
  return (
    <FormAction action={saveProspect} submit={p ? "Enregistrer la fiche" : "Créer le prospect"} className="">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <h3>Commerce</h3>
      <div className="grille">
        <Field id={f("b")} label="Nom du commerce *"><input id={f("b")} name="business_name" defaultValue={v("business_name")} required minLength={2} maxLength={120} /></Field>
        <Field id={f("s")} label="Secteur">
          <select id={f("s")} name="sector" defaultValue={v("sector")}>
            <option value="">–</option>
            {SECTORS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            {p?.sector && !SECTORS.some(([k]) => k === p.sector) && <option value={p.sector}>{p.sector}</option>}
          </select>
        </Field>
        <Field id={f("ad")} label="Adresse professionnelle"><input id={f("ad")} name="address" defaultValue={v("address")} maxLength={200} /></Field>
        <Field id={f("cp")} label="Code postal"><input id={f("cp")} name="postal_code" defaultValue={v("postal_code")} inputMode="numeric" pattern="[0-9]{5}" maxLength={5} /></Field>
        <Field id={f("c")} label="Ville"><input id={f("c")} name="city" defaultValue={v("city")} maxLength={80} /></Field>
        <Field id={f("q")} label="Quartier"><input id={f("q")} name="district" defaultValue={v("district")} maxLength={80} /></Field>
        <Field id={f("lat")} label="Latitude"><input id={f("lat")} name="latitude" defaultValue={p?.latitude ?? ""} inputMode="decimal" /></Field>
        <Field id={f("lon")} label="Longitude"><input id={f("lon")} name="longitude" defaultValue={p?.longitude ?? ""} inputMode="decimal" /></Field>
      </div>

      <h3>Coordonnées professionnelles publiques</h3>
      {opposed && <p className="opposition">Opposition à la prospection enregistrée le {new Date(p!.opposed_at!).toLocaleDateString("fr-FR")} : coordonnées effacées, aucun contact sortant.</p>}
      <div className="grille">
        <Field id={f("w")} label="Site internet"><input id={f("w")} name="website" defaultValue={v("website")} maxLength={300} placeholder="https://" /></Field>
        <Field id={f("ig")} label="Instagram professionnel"><input id={f("ig")} name="instagram" defaultValue={v("instagram")} maxLength={80} placeholder="@compte" disabled={opposed} /></Field>
        <Field id={f("t")} label="Téléphone professionnel public"><input id={f("t")} name="phone" type="tel" defaultValue={v("phone")} maxLength={30} disabled={opposed} /></Field>
        <Field id={f("e")} label="Email professionnel public"><input id={f("e")} name="email" type="email" defaultValue={v("email")} maxLength={160} disabled={opposed} /></Field>
        <Field id={f("n")} label="Interlocuteur (fonction ou prénom)"><input id={f("n")} name="contact_name" defaultValue={v("contact_name")} maxLength={80} disabled={opposed} /></Field>
      </div>
      {p?.contact && <p className="small muted">Ancien champ coordonnées : {p.contact}</p>}

      <h3>Source et qualification</h3>
      <div className="grille">
        <Field id={f("ds")} label="Source de l'information"><input id={f("ds")} name="data_source" defaultValue={v("data_source")} maxLength={120} placeholder="Site officiel, fiche Google…" /></Field>
        <Field id={f("su")} label="Lien de la source"><input id={f("su")} name="source_url" defaultValue={v("source_url")} maxLength={500} placeholder="https://" /></Field>
        <Field id={f("vo")} label="Date de vérification"><input id={f("vo")} name="verified_on" type="date" defaultValue={v("verified_on")} /></Field>
        <Field id={f("p")} label="Potentiel">
          <select id={f("p")} name="potential" defaultValue={v("potential")}>
            <option value="">–</option><option value="A">A · priorité immédiate</option><option value="B">B · intéressant</option><option value="C">C · secondaire</option>
          </select>
        </Field>
        <Field id={f("rt")} label="Tournée terrain"><input id={f("rt")} name="route" defaultValue={v("route")} maxLength={60} /></Field>
        <Field id={f("ch")} label="Canal d'acquisition">
          <select id={f("ch")} name="source" defaultValue={p?.source ?? "terrain"}>
            {CHANNELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
      </div>
      <label htmlFor={f("pr")}>Justification du potentiel (critères observables)</label>
      <input id={f("pr")} name="potential_reason" defaultValue={v("potential_reason")} maxLength={300} />

      <h3>Suivi commercial</h3>
      <div className="grille">
        <Field id={f("g")} label="Statut">
          <select id={f("g")} name="stage" defaultValue={p?.stage ?? "a_qualifier"} disabled={opposed && !isAdmin}>
            {STAGES.filter(([k]) => isAdmin || k !== "abonnement_payant" || p?.stage === k).map(([k, l]) => <option key={k} value={k}>{l}{MEASURED_STAGES.includes(k) ? " (mesuré)" : ""}</option>)}
          </select>
        </Field>
        <Field id={f("a")} label="Prochaine action"><input id={f("a")} name="next_action" defaultValue={v("next_action")} maxLength={200} /></Field>
        <Field id={f("d")} label="Date de la prochaine action"><input id={f("d")} name="next_action_on" type="date" defaultValue={v("next_action_on")} /></Field>
        <Field id={f("mv")} label="Variante de message utilisée"><input id={f("mv")} name="message_variant" defaultValue={v("message_variant")} maxLength={60} placeholder="Ex. BAR-07" /></Field>
        <Field id={f("lr")} label="Motif de refus (si perdu)">
          <select id={f("lr")} name="lost_reason" defaultValue={v("lost_reason")}>
            <option value="">–</option>{LOST_REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field id={f("du")} label="Lien de démonstration"><input id={f("du")} name="demo_url" defaultValue={v("demo_url")} maxLength={500} placeholder="https://getcumul8.com/demo/…" /></Field>
      </div>
      <label htmlFor={f("ob")}>Objections</label>
      <textarea id={f("ob")} name="objections" rows={2} defaultValue={v("objections")} maxLength={1000} />
      <label htmlFor={f("x")}>Notes</label>
      <textarea id={f("x")} name="notes" rows={3} defaultValue={v("notes")} maxLength={2000} />
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 400, marginTop: 10 }}>
        <input type="checkbox" name="do_not_contact" defaultChecked={opposed || p?.do_not_contact} disabled={opposed && !isAdmin} style={{ width: "auto" }} />
        Opposition à la prospection (statut « Ne plus contacter », téléphone, email et Instagram effacés{isAdmin ? "" : ", levée par un admin uniquement"})
      </label>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 400 }}>
        <input type="checkbox" name="is_test" defaultChecked={p?.is_test} style={{ width: "auto" }} /> Prospect de test (exclu des statistiques réelles)
      </label>
      {isAdmin && p && (
        <div style={{ maxWidth: 420 }}>
          <label htmlFor={f("est")}>Compte commerçant lié (Admin)</label>
          <select id={f("est")} name="establishment_id" defaultValue={p.establishment_id ?? ""}>
            <option value="">Aucun</option>
            {p.establishment_id && !establishments?.some((e) => e.id === p.establishment_id) && <option value={p.establishment_id}>Compte actuellement lié</option>}
            {(establishments ?? []).map((e) => <option key={e.id} value={e.id}>{e.name}{e.city ? ` · ${e.city}` : ""}</option>)}
          </select>
          <p className="small muted">Une fois lié, « Essai commencé », « Premier véritable tampon », « Actif à J+7 » et « Client payant » se mettent à jour seuls d’après les vraies données.</p>
        </div>
      )}
      {opposed && !isAdmin && <input type="hidden" name="do_not_contact" value="on" />}
      {opposed && !isAdmin && <input type="hidden" name="stage" value="ne_plus_contacter" />}
      {p?.attribution_locked_at && <p className="small muted">Attribution verrouillée depuis l&apos;activation de l&apos;essai. Tout changement passe par Admin.</p>}
    </FormAction>
  );
}
