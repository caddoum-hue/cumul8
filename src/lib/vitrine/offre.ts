// Fonctionnalités annoncées sur le site vitrine qui arrivent avec la PR « lot P0 » (fil Étude des fonctionnalités).
// Le site vitrine ne doit annoncer que ce qui est livré : passer une valeur à false retire la mention partout.
export const NOUVEAUTES = {
  /** Relance de bienvenue, le lendemain matin de l'ajout de la carte au Wallet (activable). */
  bienvenue: true,
  /** Relance « plus qu'un tampon avant votre cadeau », juste après le tampon (activable). */
  plusQuUnTampon: true,
  /** Promo envoyée à un groupe : tous, nouveaux, réguliers, absents, proches du cadeau, cadeau à récupérer. */
  groupes: true,
  /** Clients revenus dans les 7 jours après chaque message. */
  suiviRetours: true,
  /** Lien « Laisser un avis Google » sur la carte (jamais récompensé, jamais lié à un jeu). */
  avisGoogle: true,
  /** Prénom et date d'anniversaire facultatifs, message d'anniversaire activable par le commerçant. */
  anniversaire: true,
  /** Carte affichée sur l'écran verrouillé près du commerce (champ locations des pass Wallet). Livré et testé (PR 27) : 1 adresse par établissement, jamais garanti. */
  proximite: true,
  /** Tableau « Aujourd'hui » : passages du jour vs même jour des semaines précédentes + actions conseillées. */
  aujourdhui: true,
  /** Espace Clients : liste par groupe et fiche de chaque carte, avec le prénom et les coordonnées si le client les a donnés, sans anniversaire visible. Ne jamais écrire « fichier clients ». */
  espaceClients: true,
  /** Messages programmés : un jour jusqu'à 30 jours à l'avance, envoi le matin vers 10 h, mêmes quotas. */
  messagesProgrammes: true,
  /** Kit de diffusion à imprimer : affiches A5/A4/A6, chevalet papier, visuels story et publication. Aucun objet vendu. */
  kitDiffusion: true,
  /** Mode comptoir : tablette partagée, code à 4 chiffres par employé, tampon attribué, sans accès gérant. Tablette non fournie. */
  modeComptoir: true,
} as const;
