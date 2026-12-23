"use client";
import { useActionState, useState } from "react";
import { Pass } from "@/components/Pass";
import { createEstablishment } from "../actions";

// Point de départ par métier, à adapter : le commerçant voit tout de suite une carte crédible à son nom.
const METIERS: Record<string, { label: string; achat: string; seuil: number; cadeau: string; couleur: string }> = {
  cafe: { label: "Coffee shop / café", achat: "boisson achetée", seuil: 8, cadeau: "une boisson offerte", couleur: "#3B2418" },
  snack: { label: "Snack", achat: "menu acheté", seuil: 8, cadeau: "un menu offert", couleur: "#6B1E2E" },
  boulangerie: { label: "Boulangerie", achat: "formule achetée", seuil: 8, cadeau: "un dessert offert", couleur: "#8A5A24" },
  barber: { label: "Barbier / coiffure", achat: "coupe réalisée", seuil: 8, cadeau: "une coupe offerte", couleur: "#111111" },
  restaurant: { label: "Restaurant", achat: "repas pris", seuil: 8, cadeau: "un dessert offert", couleur: "#1F4D3A" },
  autre: { label: "Autre", achat: "achat", seuil: 8, cadeau: "une surprise offerte", couleur: "#0B1840" },
};

export function NouveauCommerce() {
  const [state, action, pending] = useActionState(createEstablishment, undefined);
  const [nom, setNom] = useState("");
  const [metier, setMetier] = useState("cafe");
  const [achat, setAchat] = useState<string | null>(null); // null = proposition du métier, pas encore touchée
  const [cadeau, setCadeau] = useState<string | null>(null);
  const [seuil, setSeuil] = useState("8");
  const m = METIERS[metier];
  const n = Math.min(50, Math.max(2, Number(seuil) || 2));
  return (
    <div className="g-creer">
      <form action={action} className="card">
        <fieldset>
          <legend>Votre commerce</legend>
          <label htmlFor="name">Nom de l’établissement</label>
          <input id="name" name="name" required minLength={2} maxLength={80} placeholder="Café Moka" value={nom} onChange={(e) => setNom(e.target.value)} />
          <div className="form-grille">
            <div>
              <label htmlFor="sector">Activité</label>
              <select id="sector" name="sector" value={metier} onChange={(e) => setMetier(e.target.value)}>
                {Object.entries(METIERS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="city">Ville</label>
              <input id="city" name="city" maxLength={80} placeholder="Toulouse" autoComplete="address-level2" />
            </div>
          </div>
        </fieldset>
        <fieldset>
          <legend>Votre récompense</legend>
          <p className="small muted">Une idée pour votre métier est déjà remplie. Changez-la librement.</p>
          <div className="form-grille">
            <div>
              <label htmlFor="eligible">Achat qui donne un tampon</label>
              <input id="eligible" name="eligible" required minLength={2} maxLength={120} value={achat ?? m.achat} onChange={(e) => setAchat(e.target.value)} />
            </div>
            <div>
              <label htmlFor="threshold">Nombre de tampons pour le cadeau</label>
              <input id="threshold" name="threshold" type="number" inputMode="numeric" min={2} max={50} required value={seuil} onChange={(e) => setSeuil(e.target.value)} />
            </div>
          </div>
          <label htmlFor="reward">Cadeau</label>
          <input id="reward" name="reward" required minLength={2} maxLength={120} value={cadeau ?? m.cadeau} onChange={(e) => setCadeau(e.target.value)} />
          <details className="g-details"><summary>Ajouter des conditions (facultatif)</summary>
            <label htmlFor="conditions">Conditions du cadeau</label>
            <textarea id="conditions" name="conditions" rows={2} maxLength={600} placeholder="Ex. valable sur place, non cumulable, non échangeable." />
          </details>
          <p className="small muted">Le nombre de tampons ne pourra plus changer après le premier tampon. Le cadeau, lui, reste modifiable.</p>
        </fieldset>
        <div role="status" aria-live="polite">{state?.error && <p className="alert err">{state.error}</p>}</div>
        <button className="btn large" disabled={pending}>{pending ? "Création…" : "Créer l’établissement"}</button>
        <p className="small muted" style={{ textAlign: "center", margin: "10px 0 0" }}>Gratuit. L’essai de 30 jours ne démarre qu’à l’activation.</p>
      </form>
      <aside aria-label="Aperçu de votre carte">
        <p className="kicker">Aperçu</p>
        <Pass name={nom.trim() || "Votre commerce"} color={m.couleur} sector={metier} count={Math.min(3, n - 1)} threshold={n} reward={(cadeau ?? m.cadeau) || "votre cadeau"} animate={false} />
        <p className="small muted">Logo, photo et couleurs se règlent juste après.</p>
      </aside>
    </div>
  );
}
