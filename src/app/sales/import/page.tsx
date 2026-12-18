import { requireSales } from "../access";
import { ImportClient } from "./ImportClient";

export default async function Page() {
  await requireSales("/sales/import");
  return (
    <>
      <h1>Importer des prospects</h1>
      <p className="muted">Fichier CSV (virgule ou point-virgule, UTF-8), 1 000 lignes maximum. Deux étapes : <strong>vérifier</strong> (rien n’est enregistré), puis <strong>importer</strong>.
        Les prospects importés vous sont attribués. Les doublons et les commerces opposés à la prospection ne sont jamais importés.</p>
      <p className="small"><a href="/sales/import/modele">Télécharger le modèle CSV</a> · colonnes : nom_commerce (obligatoire), secteur, ville, quartier, adresse, code_postal, latitude, longitude, site_internet, instagram, telephone_pro, email_pro, source_nom, source_url, date_verification, potentiel, justification_potentiel, tournee, canal_acquisition, statut, commercial (ignorée), derniere_interaction, prochaine_action, objections, notes, lien_demo, opposition_prospection.</p>
      <ImportClient />
    </>
  );
}
