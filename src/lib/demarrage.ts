import { PRICES } from "@/lib/pricing";

// Les 5 étapes de démarrage du gérant : même ordre et mêmes titres dans l'application, l'email de bienvenue et le guide PDF.
export const TITRES_ETAPES = {
  etablissement: "Créez votre établissement",
  carte: "Personnalisez votre carte",
  activation: "Activez votre programme",
  affiche: "Imprimez votre affiche",
  tampon: "Donnez votre premier tampon",
} as const;
export type CleEtape = keyof typeof TITRES_ETAPES;

export type EtatDemarrage = {
  status: string;
  /** 1 à la création, augmente à chaque enregistrement de la carte ou d'une image. */
  designVersion: number;
  /** Cartes créées par des clients : l'affiche est donc utilisée (l'impression, elle, ne se voit pas). */
  cartes: number;
  tampons: number;
};

export type Etape = {
  cle: CleEtape; numero: number; titre: string; aide: string; faite: boolean;
  /** Faux tant qu'une étape précédente la bloque (affiche et tampon avant l'activation). */
  disponible: boolean;
  /** Page où la faire. Absent pour l'activation, qui se fait par un bouton. */
  lien?: string; action?: string;
};

/** Étapes d'un établissement. `null` : rien n'est encore créé, seule la première est disponible. */
export function etapesDemarrage(estId: string | null, etat: EtatDemarrage | null): Etape[] {
  const base = `/manager/${estId}`;
  const active = etat?.status === "active";
  const e: Omit<Etape, "numero" | "titre">[] = [
    { cle: "etablissement", aide: "Son nom, l’achat qui donne un tampon, le nombre de tampons et le cadeau.", faite: etat !== null, disponible: true },
    { cle: "carte", aide: "Votre logo, votre photo et vos couleurs.", faite: (etat?.designVersion ?? 1) > 1, disponible: etat !== null, lien: `${base}/carte`, action: "Personnaliser" },
    { cle: "activation", aide: `Vos ${PRICES.trialDays} jours gratuits démarrent ici. Aucune carte bancaire demandée.`, faite: active, disponible: etat !== null },
    { cle: "affiche", aide: "Posez-la près de la caisse. Se coche dès qu’une première carte client est créée.", faite: (etat?.cartes ?? 0) > 0, disponible: active, lien: `${base}/affiche`, action: "Voir mon affiche" },
    { cle: "tampon", aide: "Entraînez-vous avec votre propre téléphone, en deux minutes.", faite: (etat?.tampons ?? 0) > 0, disponible: active, lien: `${base}/scan`, action: "Ouvrir le scanner" },
  ];
  return e.map((x, i) => ({ ...x, numero: i + 1, titre: TITRES_ETAPES[x.cle] }));
}

/** Le premier tampon donné, le gérant sait se servir de Cumul8 : les étapes n'ont plus à s'afficher. */
export const demarrageTermine = (etat: EtatDemarrage) => etat.tampons > 0;
