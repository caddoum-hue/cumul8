import { PRICES } from "@/lib/pricing";

// Étapes de démarrage et bonnes nouvelles, calculées uniquement sur l'activité réelle. Fonctions pures, testées.

export type Accueil = {
  clients: number; clients_7j: number; clients_7j_avant: number;
  passages: number; passages_7j: number; passages_7j_avant: number;
  revenus: number; cadeaux_remis: number; cadeaux_remis_7j: number; cadeaux_attente: number;
  kit_at: string | null;
  jalons: { clients: Record<string, string>; premier_retour: string | null; premier_cadeau: string | null };
  serie: { d: string; passages: number; clients: number }[];
};

// Titres partagés avec l'email de bienvenue (src/lib/email/templates.ts) et le guide PDF : les changer aux trois endroits.
export const TITRES_ETAPES = {
  etablissement: "Créez votre établissement",
  carte: "Personnalisez votre carte",
  activation: "Activez votre programme",
  affiche: "Imprimez votre affiche",
  tampon: "Donnez votre premier tampon",
} as const;

export type EtatDemarrage = {
  status: string;
  /** 1 à la création, augmente à chaque enregistrement de la carte ou d'une image. */
  designVersion: number;
  cartes: number;
  tampons: number;
  /** Affiche imprimée, ou QR code téléchargé. */
  kit: boolean;
  recompense: string;
};
export type CleEtape = "compte" | "recompense" | "carte" | "activation" | "affiche" | "client" | "tampon";
export type Etape = {
  cle: CleEtape; titre: string; aide: string; faite: boolean;
  /** Faux tant que l'activation la bloque. */
  disponible: boolean;
  /** Page où la faire. Absent pour l'activation, qui se fait par un bouton. */
  lien?: string; action?: string;
};

export function etapesDemarrage(estId: string, e: EtatDemarrage): Etape[] {
  const base = `/manager/${estId}`;
  const active = e.status === "active";
  return [
    { cle: "compte", titre: "Créez votre compte", aide: "", faite: true, disponible: true },
    { cle: "recompense", titre: "Définissez votre récompense", aide: e.recompense, faite: true, disponible: true, lien: `${base}/recompenses` },
    { cle: "carte", titre: TITRES_ETAPES.carte, aide: "Votre logo, vos couleurs et vos tampons, avec un aperçu en direct. Deux minutes suffisent.", faite: e.designVersion > 1, disponible: true, lien: `${base}/carte`, action: "Personnaliser" },
    { cle: "activation", titre: TITRES_ETAPES.activation, aide: `Vos ${PRICES.trialDays} jours gratuits démarrent ici. Aucune carte bancaire demandée.`, faite: active, disponible: true },
    // Une carte créée prouve que l'affiche sert, même si l'impression n'a pas été vue.
    { cle: "affiche", titre: TITRES_ETAPES.affiche, aide: "Votre QR code est dessus. Posez-la près de la caisse.", faite: active && (e.kit || e.cartes > 0), disponible: active, lien: `${base}/affiche`, action: "Voir mon affiche" },
    { cle: "client", titre: "Inscrivez votre premier client", aide: "Il scanne l’affiche et sa carte s’ouvre. Essayez d’abord avec votre propre téléphone.", faite: e.cartes > 0, disponible: active, lien: `${base}/affiche`, action: "Afficher mon QR code" },
    { cle: "tampon", titre: TITRES_ETAPES.tampon, aide: "Ouvrez le scanner et visez la carte du client.", faite: e.tampons > 0, disponible: active, lien: `${base}/scan`, action: "Ouvrir le scanner" },
  ];
}

/** Le premier tampon donné, le gérant sait se servir de Cumul8 : les étapes n'ont plus à s'afficher. */
export const demarrageTermine = (e: Pick<EtatDemarrage, "tampons">) => e.tampons > 0;

const ORDINAL: Record<number, string> = { 10: "dixième", 25: "vingt-cinquième", 50: "cinquantième", 100: "centième", 250: "250e", 500: "500e", 1000: "1 000e" };
const JOUR = 86_400_000;

/** La bonne nouvelle la plus récente (7 jours au plus). null = rien de neuf à fêter. */
export function bonneNouvelle(a: Accueil | null, maintenant = new Date()): { titre: string; texte: string } | null {
  if (!a) return null;
  const liste: { quand: string | null; poids: number; titre: (frais: boolean) => string; texte: string }[] = [
    ...Object.entries(a.jalons.clients).map(([n, quand]) => ({
      quand, poids: Number(n),
      titre: (frais: boolean) => `Votre ${Number(n) === 1 ? "premier" : ORDINAL[Number(n)] ?? `${n}e`} client ${frais ? "vient de rejoindre" : "a rejoint"} votre programme !`,
      texte: Number(n) === 1 ? "Le plus dur est fait. Proposez la carte à chaque passage en caisse." : `${a.clients} clients ont maintenant votre carte sur leur téléphone.`,
    })),
    { quand: a.jalons.premier_retour, poids: 5, titre: (f) => (f ? "Un premier client vient de revenir !" : "Un premier client est revenu !"), texte: "Il a rapporté sa carte un autre jour. C’est exactement à ça que sert votre programme." },
    { quand: a.jalons.premier_cadeau, poids: 30, titre: (f) => (f ? "Votre première récompense vient d’être remise !" : "Votre première récompense a été remise !"), texte: "Un client est allé au bout de sa carte, et il en a déjà une nouvelle qui commence." },
  ];
  const recentes = liste
    .filter((x) => x.quand && maintenant.getTime() - Date.parse(x.quand) < 7 * JOUR)
    .sort((x, y) => Math.floor(Date.parse(y.quand!) / JOUR) - Math.floor(Date.parse(x.quand!) / JOUR) || y.poids - x.poids);
  const x = recentes[0];
  return x ? { titre: x.titre(maintenant.getTime() - Date.parse(x.quand!) < 2 * JOUR), texte: x.texte } : null;
}
