// Identité de l'éditeur, reprise dans les CGV, les mentions légales et la politique de confidentialité.
// Les valeurs entre crochets sont à remplacer par Kader : tant qu'elles commencent par « [À compléter »,
// elles s'affichent surlignées sur le site pour ne pas passer inaperçues.
// Ces textes sont un modèle rédigé avec soin, pas un avis juridique.
export const EDITEUR = {
  nom: "[À compléter : prénom et nom] EI",
  enseigne: "Cumul8",
  statut: "Entrepreneur individuel (micro-entreprise)",
  siren: "[À compléter : SIREN à 9 chiffres]",
  siret: "[À compléter : SIRET à 14 chiffres]",
  immatriculation: "[À compléter : immatriculation au Registre national des entreprises (RNE)]",
  adresse: "[À compléter : adresse postale de l'entreprise ou de domiciliation]",
  telephone: "[À compléter : numéro de téléphone]",
  email: "contact@getcumul8.com",
  site: "getcumul8.com",
} as const;

export const TVA_MENTION = "TVA non applicable, art. 293 B du CGI";
export const MAJ_LEGALE = "14 décembre 2026";

export const aCompleter = (v: string) => v.startsWith("[À compléter");
