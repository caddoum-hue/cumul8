// Bandeau d'essai : quel message montrer, selon les jours restants et l'utilisation réelle. Fonctions pures, testées.

const JOUR = 86_400_000;
const parisJour = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);

/** Jours calendaires restants (heure de Paris), comme dans les emails de fin d'essai. */
export function joursRestants(fin: Date, maintenant: Date): number {
  return Math.round((Date.parse(parisJour(fin)) - Date.parse(parisJour(maintenant))) / JOUR);
}

export const dateLongue = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" });
const heure = (d: Date) => d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).replace(":", " h ");

export type SituationEssai = {
  statut: string;             // establishments.status
  abonnement: string;         // establishments.subscription_status
  finEssai: Date | null;
  clients: number;
  revenus: number;
  /** Vrai quand Stripe ne prélève qu'à la fin de l'essai (voir premierPrelevement). */
  joursConserves: boolean;
};

export type Bandeau = {
  phase: "debut" | "milieu" | "valeur" | "j7" | "j2" | "termine" | "resilie" | "impaye";
  jours: number;
  titre: string;
  texte: string;
  bouton: string;
  /** Visible aussi hors du tableau de bord (jamais sur le scanner ni la page Abonnement). */
  partout: boolean;
};

const pl = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/** null = aucun bandeau : programme pas encore ouvert, désactivé, ou abonnement confirmé ou programmé. */
export function bandeauEssai(s: SituationEssai, maintenant = new Date()): Bandeau | null {
  if (s.statut !== "active" || s.abonnement === "active" || !s.finEssai) return null;
  const encore = s.finEssai.getTime() > maintenant.getTime();
  const jours = encore ? Math.max(0, joursRestants(s.finEssai, maintenant)) : 0;

  if (s.abonnement === "past_due") {
    return { phase: "impaye", jours, titre: "Votre dernier paiement n’est pas passé", bouton: "Régler mon abonnement", partout: true,
      texte: "Mettez à jour votre moyen de paiement pour continuer à donner des tampons. Vos clients et leurs cartes sont conservés." };
  }
  if (!encore) {
    const resilie = s.abonnement === "canceled";
    return { phase: resilie ? "resilie" : "termine", jours: 0, titre: resilie ? "Votre abonnement est arrêté" : "Votre essai gratuit est terminé",
      bouton: resilie ? "Reprendre mon abonnement" : "Reprendre avec Cumul8", partout: true,
      texte: `Les nouveaux tampons sont en pause. ${s.clients > 0 ? `Vos ${pl(s.clients, "client", "clients")}, leurs tampons` : "Vos réglages"} et vos données sont conservés, et tout repart dès l’activation.` };
  }
  const garde = s.joursConserves ? ` Vos jours gratuits restants sont conservés : premier prélèvement à la fin de l’essai.` : "";
  if (jours <= 2) {
    return { phase: "j2", jours, partout: true, bouton: "Activer mon abonnement",
      titre: jours === 0 ? `Votre essai se termine aujourd’hui à ${heure(s.finEssai)}` : jours === 1 ? "Votre essai se termine demain" : "Plus que 2 jours d’essai",
      texte: `Activez votre abonnement pour continuer à donner des tampons sans interruption.${garde}` };
  }
  if (jours <= 7) {
    return { phase: "j7", jours, partout: true, bouton: "Continuer avec Cumul8", titre: `Votre essai se termine dans ${jours} jours`,
      texte: `${s.clients > 0 ? `${pl(s.clients, "client a", "clients ont")} déjà votre carte. ` : ""}Anticipez la suite pour continuer à récompenser vos clients sans interruption.${garde}` };
  }
  if (s.clients >= 5) {
    const retour = s.revenus >= 3;
    return { phase: "valeur", jours, partout: false, bouton: "Activer mon abonnement",
      titre: retour ? `${s.revenus} clients sont déjà revenus vous voir` : `${s.clients} clients ont déjà votre carte`,
      texte: `${retour ? `Et ${s.clients} clients ont votre carte.` : "Votre programme est lancé."} Continuez à les fidéliser au-delà de votre essai.${garde}` };
  }
  if (jours <= 20) {
    return { phase: "milieu", jours, partout: false, titre: "Déjà convaincu ?", bouton: "Activer mon abonnement",
      texte: `Activez votre abonnement quand vous voulez pour assurer la continuité de votre programme.${garde}` };
  }
  return { phase: "debut", jours, partout: false, titre: "Bienvenue chez Cumul8 !", bouton: "Découvrir mon abonnement",
    texte: `Il vous reste ${jours} jours pour tout essayer, sans carte bancaire.` };
}

/** Stripe refuse une fin d'essai à moins de 48 h. Marge de 10 minutes pour l'aller-retour. */
const MINIMUM_STRIPE = 2 * JOUR + 10 * 60_000;

/**
 * Date du premier prélèvement. `conserve` = règle proposée (prélever à la fin de l'essai) ;
 * sinon règle actuelle : prélèvement immédiat. null = tout de suite.
 */
export function premierPrelevement(finEssai: Date | null, conserve: boolean, maintenant = new Date()): Date | null {
  if (!conserve || !finEssai || finEssai.getTime() <= maintenant.getTime()) return null;
  return new Date(Math.max(finEssai.getTime(), maintenant.getTime() + MINIMUM_STRIPE));
}

/** Statuts Stripe d'un abonnement qui n'existe plus : le commerçant peut souscrire de nouveau. */
export const ABONNEMENT_FINI = ["canceled", "incomplete_expired"];
