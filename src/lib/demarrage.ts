// Étapes de démarrage et bonnes nouvelles, calculées uniquement sur l'activité réelle. Fonctions pures, testées.

export type Accueil = {
  clients: number; clients_7j: number; clients_7j_avant: number;
  passages: number; passages_7j: number; passages_7j_avant: number;
  revenus: number; cadeaux_remis: number; cadeaux_remis_7j: number; cadeaux_attente: number;
  kit_at: string | null;
  jalons: { clients: Record<string, string>; premier_retour: string | null; premier_cadeau: string | null };
  serie: { d: string; passages: number; clients: number }[];
};

export type Etape = { cle: string; titre: string; aide: string; fait: boolean; lien?: string; bouton?: string };

export function etapesDemarrage(o: { base: string; statut: string; designVersion: number; accueil: Accueil | null; cadeau: string; seuil: number }): Etape[] {
  const a = o.accueil;
  const ouvert = o.statut !== "draft";
  const clients = (a?.clients ?? 0) > 0, passages = (a?.passages ?? 0) > 0;
  return [
    { cle: "compte", titre: "Créer votre compte", aide: "C’est fait, bienvenue.", fait: true },
    { cle: "recompense", titre: "Définir votre récompense", aide: `${o.seuil} tampons = ${o.cadeau}. Modifiable dans « Ma carte ».`, fait: true, lien: `${o.base}/recompenses` },
    { cle: "carte", titre: "Personnaliser votre carte", aide: "Logo, couleurs, dessin des tampons : 2 minutes, avec un aperçu en direct.", fait: o.designVersion > 1, lien: `${o.base}/carte`, bouton: "Personnaliser" },
    { cle: "ouvrir", titre: "Ouvrir votre programme", aide: "Démarre vos 30 jours gratuits. Aucune carte bancaire, aucun paiement automatique.", fait: ouvert },
    // Un client déjà inscrit prouve que le QR code circule, même si le téléchargement n'a pas été vu.
    { cle: "qr", titre: "Télécharger votre QR code", aide: "Affiche à poser près de la caisse, ou QR code seul.", fait: ouvert && (Boolean(a?.kit_at) || clients), lien: `${o.base}/affiche`, bouton: "Voir mes affiches" },
    { cle: "client", titre: "Inscrire votre premier client", aide: "Il scanne votre affiche et sa carte s’ouvre. Essayez avec votre propre téléphone.", fait: clients, lien: `${o.base}/affiche`, bouton: "Afficher mon QR code" },
    { cle: "passage", titre: "Enregistrer votre premier passage", aide: "Scannez la carte du client et ajoutez son premier tampon.", fait: passages, lien: `${o.base}/scan`, bouton: "Ouvrir le scanner" },
  ];
}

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
