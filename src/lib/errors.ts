const MESSAGES: Record<string, string> = {
  not_authenticated: "Votre session a expiré. Reconnectez-vous.",
  forbidden: "Vous n'avez pas les droits pour cette action.",
  not_found: "Élément introuvable.",
  invalid_input: "Certaines informations sont invalides.",
  rate_limited: "Trop de tentatives. Patientez quelques minutes.",
  establishment_inactive: "Le programme de fidélité de cet établissement n'est pas actif.",
  cooldown: "Un tampon vient déjà d'être ajouté sur cette carte. Patientez un instant avant d'en ajouter un autre.",
  reward_not_available: "Ce cadeau n'est plus disponible (déjà utilisé ou annulé).",
  reward_already_used: "Annulation impossible : le cadeau correspondant a déjà été utilisé.",
  already_reversed: "Ce tampon a déjà été annulé.",
  program_locked: "Le nombre de tampons ne peut plus être modifié : des clients ont déjà commencé à cumuler.",
  invitation_invalid: "Invitation invalide, expirée, déjà utilisée ou destinée à une autre adresse email.",
  card_not_found: "Carte introuvable ou QR code expiré. Demandez au client de rouvrir sa carte.",
  code_invalid: "Code incorrect ou expiré.",
  slug_taken: "Cette adresse de page est déjà prise. Choisissez-en une autre.",
  message_quota: "Limite atteinte : 1 message par jour et 3 par semaine au maximum, pour ne pas lasser vos clients.",
  message_duplicate: "Vous avez déjà envoyé ce message ce mois-ci. Changez-le un peu pour qu’il soit remarqué.",
  no_group_recipients: "Aucun client de ce groupe n’a ajouté votre carte à son Wallet : personne ne recevrait ce message.",
  no_wallet_recipients: "Aucun client n’a encore ajouté votre carte à son Apple Wallet ou Google Wallet : personne ne recevrait ce message.",
  network: "Connexion impossible. Rien n'a été enregistré. Réessayez.",
};

export function errorCode(message: string | undefined | null): string {
  if (!message) return "unknown";
  const code = Object.keys(MESSAGES).find((k) => message === k || message.includes(k));
  return code ?? "unknown";
}

export function frenchError(code: string): string {
  return MESSAGES[code] ?? "Une erreur est survenue. Rien n'a été enregistré. Réessayez.";
}
