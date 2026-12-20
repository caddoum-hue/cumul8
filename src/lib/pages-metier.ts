// Pages d'atterrissage par métier (/coffee-shop, /barbier). Contenu propre à chaque métier,
// composants communs au site vitrine. Commerces de démonstration fictifs, aucun chiffre inventé.

/** Carte de démonstration de la page métier (commerce fictif). */
export type CarteParcours = {
  name: string; sector: string; color: string; threshold: number; reward: string;
  initiale: string; // lettre de l'icône de notification
  notif: string; // texte de la notification Wallet
};

export type PageMetier = {
  slug: string;
  exemple: string; // carte d'exemple du site vitrine (src/lib/vitrine/cartes.ts)
  secteur: string; // pré-rempli dans le formulaire d'aperçu
  titreSeo: string;
  descriptionSeo: string;
  kicker: string;
  titre: string;
  titreAccent: string;
  chapo: string;
  carte: CarteParcours;
  arguments: { titre: string; texte: string }[];
  recompenses: { idee: string; tampons: number; pourquoi: string }[];
  faq: [string, string][];
};

export const PAGES_METIER: Record<string, PageMetier> = {
  "coffee-shop": {
    slug: "coffee-shop",
    exemple: "coffee",
    secteur: "coffee shop",
    titreSeo: "Carte de fidélité pour coffee shop, sur téléphone",
    descriptionSeo: "La carte à tampons des coffee shops indépendants : le 11e café offert, dans le téléphone de vos clients, sans appli. Aperçu de votre carte offert, essai 30 jours sans carte bancaire.",
    kicker: "Pour les coffee shops",
    titre: "Ils passent tous les matins.",
    titreAccent: "Donnez-leur une raison de rester chez vous.",
    chapo: "Une carte à tampons dans leur téléphone, sans appli : le café offert approche à chaque passage, votre équipe valide le tampon en un scan, et Cumul8 relance ceux qui ne passent plus.",
    carte: {
      name: "Café Moka", sector: "cafe", color: "#5B3A29", threshold: 10, reward: "Le 11e café offert", initiale: "M",
      notif: "Ça fait une semaine ! Plus que 2 tampons avant votre café offert. À demain ?",
    },
    arguments: [
      { titre: "Pensé pour le rush du matin", texte: "Le client montre sa carte, le vendeur la scanne avec le téléphone de la boutique : un tampon, une confirmation, au suivant. Pas de caisse à brancher." },
      { titre: "Face à l’appli de la chaîne d’en face", texte: "Vos habitués gardent une carte à votre nom dans leur téléphone, sans rien télécharger. Même rituel que la carte papier, sans l’oublier à la maison." },
      { titre: "Le client qui disparaît, vous le voyez", texte: "Le tableau de bord montre combien de cartes reviennent. Si la carte est dans leur Wallet, un rappel part quand un habitué ne passe plus (si vous l’activez)." },
    ],
    recompenses: [
      { idee: "Le 11e café offert", tampons: 10, pourquoi: "Le classique que tout le monde comprend : une boisson par passage, simple au comptoir." },
      { idee: "Une viennoiserie offerte avec le café", tampons: 8, pourquoi: "Moins coûteux qu’une boisson, et ça fait découvrir votre vitrine." },
      { idee: "La boisson du mois offerte", tampons: 10, pourquoi: "Pour mettre en avant une nouveauté ou une boisson de saison." },
    ],
    faq: [
      ["Ça ne ralentit pas la file le matin ?", "Le vendeur scanne le QR de la carte du client avec le téléphone de la boutique et confirme : c’est le seul geste en plus. Le client n’a rien à installer ni à remplir."],
      ["Un client prend deux cafés : il a deux tampons ?", "Chaque scan ajoute un tampon. Vous décidez ce qui donne un tampon (un passage, une boisson…), c’est écrit sur la carte, et vous réglez un délai minimum entre deux tampons sur la même carte pour éviter les erreurs."],
      ["Mes clients doivent donner leur numéro ?", "Non. Aucun nom ni téléphone n’est demandé pour créer sa carte : le client scanne l’affiche au comptoir et sa carte s’ouvre."],
      ["Je peux leur envoyer une promo ?", "Oui, aux clients qui ont ajouté leur carte à Apple Wallet ou Google Wallet : 1 promo par jour et 3 par semaine au maximum, un rappel du cadeau oublié, et une relance des absents si vous l’activez."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
  barbier: {
    slug: "barbier",
    exemple: "barber",
    secteur: "barbier",
    titreSeo: "Carte de fidélité pour barbier et barbershop, sur téléphone",
    descriptionSeo: "La carte à tampons des barbers indépendants : la taille de barbe offerte à la 6e coupe, dans le téléphone de vos clients, sans appli. Aperçu de votre carte offert, essai 30 jours sans carte bancaire.",
    kicker: "Pour les barbiers",
    titre: "Une coupe toutes les 3 semaines,",
    titreAccent: "pas toutes les 5.",
    chapo: "Une carte à tampons dans le téléphone de vos clients, sans appli : la récompense approche à chaque coupe, vous validez le tampon en un scan, et Cumul8 relance le client qui tarde à revenir.",
    carte: {
      name: "Barber Exemple", sector: "barber", color: "#24364F", threshold: 6, reward: "Taille de barbe offerte", initiale: "B",
      notif: "Ça fait 5 semaines ! Plus qu’une coupe avant votre taille de barbe offerte.",
    },
    arguments: [
      { titre: "Seul au fauteuil ? Ça suffit", texte: "Un téléphone avec un appareil photo et l’affiche au comptoir : vous scannez la carte du client au moment du paiement, entre deux coupes." },
      { titre: "Des barbers à chaque coin de rue", texte: "Le client qui voit sa récompense approcher a une raison de revenir chez vous plutôt que d’essayer le salon d’à côté." },
      { titre: "Le rappel au bon moment", texte: "Si la carte est dans son Wallet, un message part quand un client dépasse le délai que vous choisissez (à partir de 14 jours), avec ce qu’il lui reste avant sa récompense." },
    ],
    recompenses: [
      { idee: "Taille de barbe offerte", tampons: 6, pourquoi: "Peu coûteuse pour vous, très appréciée, et elle fait découvrir une prestation." },
      { idee: "Coupe à moitié prix", tampons: 6, pourquoi: "Simple à comprendre, sans offrir une coupe entière." },
      { idee: "Soin du visage offert", tampons: 8, pourquoi: "Pour faire monter en gamme les habitués." },
    ],
    faq: [
      ["Mes clients réservent sur une appli de rendez-vous : c’est compatible ?", "Cumul8 ne touche pas à votre agenda. La carte se tamponne au moment du paiement, quelle que soit la façon dont le client a réservé."],
      ["Coupe simple, coupe + barbe : même tampon ?", "C’est vous qui décidez ce qui donne un tampon, et c’est écrit sur la carte du client. Le plus simple : un tampon par passage."],
      ["Mes clients doivent donner leur numéro ?", "Non. Aucun nom ni téléphone n’est demandé pour créer sa carte : le client scanne l’affiche et sa carte s’ouvre dans son navigateur."],
      ["Et si je change la récompense ?", "Le cadeau peut être modifié. Le nombre de tampons, lui, ne change plus après le premier tampon, pour rester juste avec vos clients."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
};
