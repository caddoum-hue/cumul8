// Identité de l'éditeur, reprise dans les CGV, les mentions légales et la politique de confidentialité.
// Les valeurs entre crochets sont à remplacer par Kader : tant qu'elles commencent par « [À compléter »,
// elles s'affichent surlignées sur le site pour ne pas passer inaperçues.
// Ces textes sont un modèle rédigé avec soin, pas un avis juridique.
export const EDITEUR = {
  nom: "Cheick Doumbouya EI",
  enseigne: "Cumul8",
  statut: "Entrepreneur individuel (micro-entreprise)",
  siren: "849 670 401",
  siret: "849 670 401 00017",
  immatriculation: "Immatriculé au Registre national des entreprises (RNE)",
  adresse: "22 cheminement Le Tintoret, 31100 Toulouse, France",
  telephone: "06 53 75 93 77",
  email: "contact@getcumul8.com",
  site: "getcumul8.com",
} as const;

export const TVA_MENTION = "TVA non applicable, art. 293 B du CGI";
export const MAJ_LEGALE = "14 décembre 2026";

export const aCompleter = (v: string) => v.startsWith("[À compléter");
