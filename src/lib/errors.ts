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
  paper_already_imported: "Une carte papier a déjà été reprise sur cette carte. Le gérant peut annuler cette reprise dans Statistiques.",
  paper_import_disabled: "La reprise des cartes papier est désactivée dans les paramètres du commerce.",
  program_locked: "Le nombre de tampons ne peut plus être modifié : des clients ont déjà commencé à cumuler.",
  invitation_invalid: "Invitation invalide, expirée, déjà utilisée ou destinée à une autre adresse email.",
  card_not_found: "Carte introuvable ou QR code expiré. Demandez au client de rouvrir sa carte.",
  code_invalid: "Code incorrect ou expiré.",
  slug_taken: "Cette adresse de page est déjà prise. Choisissez-en une autre.",
  message_quota: "Limite atteinte : 1 message par jour et 3 par semaine au maximum, pour ne pas lasser vos clients.",
  message_duplicate: "Vous avez déjà envoyé ce message ce mois-ci. Changez-le un peu pour qu’il soit remarqué.",
  message_quota_scheduled: "Une autre promo part déjà à moins de 24 h de cette date, ou la limite de 3 par semaine serait dépassée. Choisissez un autre jour.",
  no_group_recipients: "Aucun client de ce groupe n’a ajouté votre carte à son Wallet : personne ne recevrait ce message.",
  no_wallet_recipients: "Aucun client n’a encore ajouté votre carte à son Apple Wallet ou Google Wallet : personne ne recevrait ce message.",
  counter_pin_invalid: "Code employé inconnu. Vérifiez vos 4 chiffres.",
  counter_pin_taken: "Ce code est déjà pris par un autre employé. Choisissez-en un autre.",
  counter_staff_limit: "30 codes employés au maximum. Retirez ceux qui ne servent plus.",
  counter_locked: "Trop de codes faux : la tablette est bloquée 10 minutes.",
  counter_device_revoked: "Cette tablette n’est plus reliée au commerce. Demandez un nouveau code d’appairage au gérant.",
  counter_pairing_invalid: "Code d’appairage faux ou expiré (il dure 10 minutes). Demandez-en un nouveau.",
  network: "Connexion impossible. Rien n'a été enregistré. Réessayez.",
};

export function errorCode(message: string | undefined | null): string {
  if (!message) return "unknown";
  if (message in MESSAGES) return message;
  // Le code le plus long d'abord : « card_not_found » ne doit pas être lu comme « not_found ».
  const code = Object.keys(MESSAGES).sort((a, b) => b.length - a.length).find((k) => message.includes(k));
  return code ?? "unknown";
}

export function frenchError(code: string): string {
  return MESSAGES[code] ?? "Une erreur est survenue. Rien n'a été enregistré. Réessayez.";
}
