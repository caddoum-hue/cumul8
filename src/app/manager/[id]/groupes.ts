/** Groupes de clients pour cibler un message (calculés en base, sans donnée personnelle). */
export const GROUPS = [
  { key: "all", label: "Tous", help: "Toutes les cartes ajoutées à un Wallet" },
  { key: "nouveaux", label: "Nouveaux", help: "Carte créée il y a moins de 30 jours" },
  { key: "reguliers", label: "Réguliers", help: "3 passages ou plus ces 30 derniers jours" },
  { key: "absents", label: "Absents", help: "Pas venus depuis plus de 30 jours" },
  { key: "proches", label: "Proches du cadeau", help: "Plus que 1 ou 2 tampons" },
  { key: "cadeau", label: "Cadeau à récupérer", help: "Un cadeau gagné pas encore utilisé" },
] as const;
