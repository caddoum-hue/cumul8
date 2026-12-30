// Pages d'atterrissage par métier (/coffee-shop, /barbier, /restaurant…), servies par src/app/(vitrine)/[metier]. Contenu propre à chaque métier,
// composants communs au site vitrine. Commerces de démonstration fictifs, aucun chiffre inventé.

/** Carte de démonstration de la page métier (commerce fictif). */
export type CarteParcours = {
  name: string; sector: string; color: string; threshold: number; reward: string;
  initiale: string; // lettre de l'icône de notification
  notif: string; // texte de la notification Wallet
};

export type PageMetier = {
  slug: string;
  lien: string; // libellé des liens internes (« Barbiers »)
  exemple: string; // carte d'exemple du site vitrine (src/lib/vitrine/cartes.ts)
  secteur: string; // pré-rempli dans le formulaire d'aperçu
  titreSeo: string;
  descriptionSeo: string;
  kicker: string;
  titre: string; // grand titre : contient « carte de fidélité » et le métier
  titreAccent: string;
  accroche: string; // phrase forte sous le titre
  chapo: string;
  carte: CarteParcours;
  arguments: { titre: string; texte: string }[];
  reglages: { titre: string; texte: string }[]; // « Comment la régler » : conseils propres au métier
  recompenses: { idee: string; tampons: number; pourquoi: string }[];
  faq: [string, string][];
};

export const PAGES_METIER: Record<string, PageMetier> = {
  "coffee-shop": {
    slug: "coffee-shop",
    lien: "Cafés et coffee shops",
    exemple: "coffee",
    secteur: "coffee shop",
    titreSeo: "Carte à tampons digitale pour café et coffee shop",
    descriptionSeo: "La carte à tampons de votre café passe dans le téléphone de vos clients, sans application à télécharger : un scan, un tampon, le 11e café offert. Essai 30 jours sans carte bancaire.",
    kicker: "Pour les cafés et coffee shops",
    titre: "La carte de fidélité à tampons",
    titreAccent: "des cafés et coffee shops.",
    accroche: "Ils passent tous les matins. Donnez-leur une raison de rester chez vous.",
    chapo: "Une carte à tampons digitale dans leur téléphone, sans application à télécharger : le café offert approche à chaque passage, votre équipe valide le tampon en un scan, et Cumul8 relance ceux qui ne passent plus.",
    carte: {
      name: "Café Moka", sector: "cafe", color: "#5B3A29", threshold: 10, reward: "Le 11e café offert", initiale: "M",
      notif: "Ça fait une semaine ! Plus que 2 tampons avant votre café offert. À demain ?",
    },
    arguments: [
      { titre: "Pensé pour le rush du matin", texte: "Le client montre sa carte, le vendeur la scanne avec le téléphone de la boutique : un tampon, une confirmation, au suivant. Pas de caisse à brancher." },
      { titre: "Face à l’appli de la chaîne d’en face", texte: "Vos habitués gardent une carte à votre nom dans leur téléphone, sans rien télécharger. Même rituel que la carte papier, sans l’oublier à la maison." },
      { titre: "Le client qui disparaît, vous le voyez", texte: "Le tableau de bord montre combien de cartes reviennent. Si la carte est dans leur Wallet, un rappel part quand un habitué ne passe plus (si vous l’activez)." },
    ],
    reglages: [
      { titre: "Un tampon par boisson ou par passage", texte: "Par boisson, le client qui commande pour deux avance plus vite. Par passage, c’est plus simple quand il y a la queue." },
      { titre: "8 à 10 tampons", texte: "Pour quelqu’un qui passe plusieurs fois par semaine, le cadeau reste à portée de vue sans arriver trop vite." },
      { titre: "Une relance après 14 jours", texte: "Un habitué du matin qui disparaît deux semaines a peut-être changé de trottoir. C’est le délai le plus court possible." },
    ],
    recompenses: [
      { idee: "Le 11e café offert", tampons: 10, pourquoi: "Le classique que tout le monde comprend : une boisson par passage, simple au comptoir." },
      { idee: "Une viennoiserie offerte avec le café", tampons: 8, pourquoi: "Moins coûteux qu’une boisson, et ça fait découvrir votre vitrine." },
      { idee: "La boisson du mois offerte", tampons: 10, pourquoi: "Pour mettre en avant une nouveauté ou une boisson de saison." },
    ],
    faq: [
      ["Faut-il une application pour la carte à tampons ?", "Non, vos clients ne téléchargent rien. Ils scannent l’affiche au comptoir, la carte à tampons du café s’ouvre dans leur téléphone, et ils peuvent l’ajouter à Apple Wallet ou Google Wallet."],
      ["Quelle différence avec une carte à tampons en papier ?", "La règle reste la même : un café, un tampon, un cadeau au bout. Mais la carte ne s’oublie plus à la maison, plus de cartes à réimprimer, et vous voyez combien de clients reviennent."],
      ["Ça ne ralentit pas la file le matin ?", "Le vendeur scanne le QR de la carte du client avec le téléphone de la boutique et confirme : c’est le seul geste en plus. Le client n’a rien à installer ni à remplir."],
      ["Un client prend deux cafés : il a deux tampons ?", "Chaque scan ajoute un tampon. Vous décidez ce qui donne un tampon (un passage, une boisson…), c’est écrit sur la carte, et vous réglez un délai minimum entre deux tampons sur la même carte pour éviter les erreurs."],
      ["Mes clients doivent donner leur numéro ?", "Non. Aucun numéro ni email n’est demandé pour créer sa carte, et le prénom reste facultatif : le client scanne l’affiche au comptoir et sa carte s’ouvre."],
      ["Je peux leur envoyer une promo ?", "Oui, aux clients qui ont ajouté leur carte à Apple Wallet ou Google Wallet : 1 promo par jour et 3 par semaine au maximum, un rappel du cadeau oublié, et une relance des absents si vous l’activez."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
  barbier: {
    slug: "barbier",
    lien: "Barbiers",
    exemple: "barber",
    secteur: "barbier",
    titreSeo: "Carte de fidélité pour barbier et barbershop, sur téléphone",
    descriptionSeo: "La carte à tampons des barbers indépendants : la taille de barbe offerte à la 6e coupe, dans le téléphone de vos clients, sans appli. Aperçu de votre carte offert, essai 30 jours sans carte bancaire.",
    kicker: "Pour les barbiers",
    titre: "La carte de fidélité digitale",
    titreAccent: "des barbiers.",
    accroche: "Une coupe toutes les 3 semaines, pas toutes les 5.",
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
    reglages: [
      { titre: "Un tampon par passage", texte: "Coupe, barbe ou les deux : la même règle pour tout le monde, rien à expliquer au fauteuil." },
      { titre: "5 à 8 tampons", texte: "Avec une coupe toutes les 3 ou 4 semaines, une carte de 10 tampons prendrait presque un an. Restez court." },
      { titre: "Une relance après 35 jours", texte: "Assez tard pour ne pas déranger celui qui vient tous les mois, assez tôt pour rattraper celui qui oublie." },
    ],
    recompenses: [
      { idee: "Taille de barbe offerte", tampons: 6, pourquoi: "Peu coûteuse pour vous, très appréciée, et elle fait découvrir une prestation." },
      { idee: "Coupe à moitié prix", tampons: 6, pourquoi: "Simple à comprendre, sans offrir une coupe entière." },
      { idee: "Soin du visage offert", tampons: 8, pourquoi: "Pour faire monter en gamme les habitués." },
    ],
    faq: [
      ["Mes clients réservent sur une appli de rendez-vous : c’est compatible ?", "Cumul8 ne touche pas à votre agenda. La carte se tamponne au moment du paiement, quelle que soit la façon dont le client a réservé."],
      ["Coupe simple, coupe + barbe : même tampon ?", "C’est vous qui décidez ce qui donne un tampon, et c’est écrit sur la carte du client. Le plus simple : un tampon par passage."],
      ["Mes clients doivent donner leur numéro ?", "Non. Aucun numéro ni email n’est demandé pour créer sa carte, et le prénom reste facultatif : le client scanne l’affiche et sa carte s’ouvre dans son navigateur."],
      ["Et si je change la récompense ?", "Le cadeau peut être modifié. Le nombre de tampons, lui, ne change plus après le premier tampon, pour rester juste avec vos clients."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
  restaurant: {
    slug: "restaurant",
    lien: "Restaurants",
    exemple: "restaurant",
    secteur: "restaurant",
    titreSeo: "Carte de fidélité pour restaurant, sur téléphone",
    descriptionSeo: "La carte de fidélité digitale des restaurants indépendants : un tampon par repas, un dessert offert, dans le téléphone de vos clients et sans appli. Essai 30 jours sans carte bancaire.",
    kicker: "Pour les restaurants",
    titre: "La carte de fidélité digitale",
    titreAccent: "des restaurants.",
    accroche: "Le midi, ils hésitent entre plusieurs adresses. Faites pencher la balance.",
    chapo: "Une carte à tampons dans le téléphone de vos clients, sans appli : chaque repas les rapproche du dessert offert, le tampon se valide en un scan au moment de l’addition, et Cumul8 relance ceux qu’on ne voit plus.",
    carte: {
      name: "Chez Colette", sector: "restaurant", color: "#23402F", threshold: 8, reward: "Un dessert offert", initiale: "C", notif: "Plus que 2 repas avant votre dessert offert. On vous garde une table ce midi ?",
    },
    arguments: [
      { titre: "Au moment de l’addition", texte: "Le client ouvre sa carte, votre serveur la scanne avec un téléphone et confirme. Rien à brancher sur la caisse, rien à remplir pour le client." },
      { titre: "Remplir un service calme", texte: "Une salle vide le mardi ? Envoyez une offre du jour aux clients qui ont la carte dans leur Wallet, ou seulement à ceux qui ne sont pas venus depuis longtemps." },
      { titre: "Votre salle change, la carte reste", texte: "Invitez vos serveurs, retirez leur accès quand ils partent. Ils scannent et valident, sans voir vos réglages ni votre abonnement." },
    ],
    reglages: [
      { titre: "Un tampon par repas", texte: "Choisissez si c’est un tampon par personne ou par table, et écrivez-le sur la carte : votre équipe répondra toujours la même chose." },
      { titre: "6 à 8 tampons", texte: "Pour la clientèle du midi, c’est un à deux mois de déjeuners. Pour un restaurant surtout ouvert le soir, visez plutôt 5." },
      { titre: "Une relance après 30 jours", texte: "Le bon rythme pour un client du midi. Si vos clients viennent surtout le week-end ou en soirée, allongez le délai." },
    ],
    recompenses: [
      { idee: "Un dessert offert", tampons: 8, pourquoi: "Il s’ajoute au repas au lieu de le remplacer : le client revient et commande un plat." },
      { idee: "Le café gourmand offert", tampons: 6, pourquoi: "Un petit geste en fin de repas, qui arrive vite." },
      { idee: "Le plat du jour offert", tampons: 10, pourquoi: "Plus généreux, pour ceux qui déjeunent chez vous chaque semaine." },
    ],
    faq: [
      ["Une table de quatre, ça fait combien de tampons ?", "C’est vous qui fixez la règle, et elle est écrite sur la carte. Le plus courant est un tampon par carte présentée : chaque convive peut avoir la sienne."],
      ["Et les commandes sur les plateformes de livraison ?", "Le tampon se donne en scannant la carte du client, donc sur place ou au retrait. Vous pouvez préciser « hors livraison » dans les conditions."],
      ["Mes serveurs ont besoin d’un compte ?", "Vous pouvez les inviter un par un, ou utiliser le mode comptoir : une tablette partagée et un code à 4 chiffres par employé."],
      ["Le client doit-il laisser son email ?", "Non. Il scanne votre affiche et sa carte s’ouvre dans son navigateur. Il peut ensuite l’ajouter à Apple Wallet ou Google Wallet."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
  boulangerie: {
    slug: "boulangerie",
    lien: "Boulangeries",
    exemple: "boulangerie",
    secteur: "boulangerie",
    titreSeo: "Carte de fidélité pour boulangerie, sur téléphone",
    descriptionSeo: "La carte de fidélité digitale des boulangeries artisanales : un tampon dès le montant de votre choix, une viennoiserie offerte, sans appli à télécharger. Essai 30 jours sans carte bancaire.",
    kicker: "Pour les boulangeries",
    titre: "La carte de fidélité digitale",
    titreAccent: "des boulangeries.",
    accroche: "Ils achètent leur pain tous les jours. Autant que ce soit chez vous.",
    chapo: "Une carte à tampons dans le téléphone de vos clients, sans appli : chaque passage les rapproche de la viennoiserie offerte, le tampon se valide en un scan, et la carte ne finit pas au fond d’un tiroir.",
    carte: {
      name: "Le Fournil", sector: "boulangerie", color: "#C0573C", threshold: 10, reward: "Une viennoiserie offerte", initiale: "F", notif: "Plus que 2 tampons avant votre viennoiserie offerte. À demain matin ?",
    },
    arguments: [
      { titre: "Un minimum d’achat, si vous voulez", texte: "Une baguette seule ne donne pas forcément droit à un tampon. Fixez votre règle, par exemple « un tampon dès 3 € d’achat », et elle s’affiche sur la carte." },
      { titre: "La file du dimanche matin", texte: "Le client sort son téléphone en attendant son tour, votre équipe scanne et confirme. Un geste, et on passe au suivant." },
      { titre: "Faire goûter autre chose", texte: "Galette, bûche, nouveau pain spécial : annoncez-le aux clients qui ont la carte dans leur Wallet, avec vos mots." },
    ],
    reglages: [
      { titre: "Un tampon dès un montant", texte: "À 3 €, le client du pain quotidien ajoute souvent un croissant pour avoir son tampon. À vous de placer la barre." },
      { titre: "10 tampons", texte: "Vos clients passent souvent : dix tampons se remplissent en quelques semaines." },
      { titre: "Deux minutes entre deux tampons", texte: "Ce délai évite les doublons quand deux vendeurs scannent la même carte. Il se règle dans votre espace." },
    ],
    recompenses: [
      { idee: "Une viennoiserie offerte", tampons: 10, pourquoi: "Le cadeau que tout le monde comprend, avec un coût que vous maîtrisez." },
      { idee: "Une baguette tradition offerte", tampons: 8, pourquoi: "Pour récompenser l’achat le plus régulier." },
      { idee: "Une pâtisserie individuelle offerte", tampons: 15, pourquoi: "Pour faire découvrir la vitrine aux clients qui ne prennent que du pain." },
    ],
    faq: [
      ["Mes vendeuses n’ont pas le temps au coup de feu.", "Le geste se limite à scanner et confirmer. Et si la file est trop longue, le client peut présenter sa carte à son prochain passage : c’est vous qui décidez."],
      ["Mes clients âgés vont-ils s’en servir ?", "Ceux qui ont un smartphone scannent l’affiche avec l’appareil photo, sans rien installer ni créer de mot de passe. Pour les autres, rien ne vous empêche de garder la carte papier à côté."],
      ["Un client peut-il cumuler plusieurs tampons d’un coup ?", "Un scan donne un tampon. Le délai entre deux tampons sur la même carte évite les erreurs."],
      ["J’ai deux boulangeries.", "Chaque établissement a sa carte, son affiche et ses clients. Le tarif s’entend par établissement."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
  coiffeur: {
    slug: "coiffeur",
    lien: "Coiffeurs",
    exemple: "coiffeur",
    secteur: "coiffeur",
    titreSeo: "Carte de fidélité pour salon de coiffure, sur téléphone",
    descriptionSeo: "La carte de fidélité digitale des salons de coiffure indépendants : un tampon par visite, un soin offert, et un rappel quand une cliente tarde à revenir. Essai 30 jours sans carte bancaire.",
    kicker: "Pour les coiffeurs",
    titre: "La carte de fidélité digitale",
    titreAccent: "des salons de coiffure.",
    accroche: "Entre deux rendez-vous, on vous oublie vite. Restez dans leur téléphone.",
    chapo: "Une carte à tampons dans le téléphone de vos clientes et clients, sans appli : chaque visite les rapproche du soin offert, et Cumul8 leur envoie un rappel quand le prochain rendez-vous se fait attendre.",
    carte: {
      name: "Studio Mèche", sector: "barber", color: "#6B1E2E", threshold: 5, reward: "Un soin offert", initiale: "S", notif: "Déjà deux mois ! Plus que 2 visites avant votre soin offert.",
    },
    arguments: [
      { titre: "Le rappel qui tombe juste", texte: "Choisissez le délai après lequel une cliente est considérée absente. Si sa carte est dans son Wallet, elle reçoit un message, une seule fois par absence." },
      { titre: "Pas un programme de plus à gérer", texte: "Un scan à l’encaissement et c’est fini. Pas de fiche à remplir, pas de points à calculer." },
      { titre: "Une carte aux couleurs du salon", texte: "Logo, couleurs, forme des tampons, photo : la carte ressemble à votre salon, pas à un logiciel." },
    ],
    reglages: [
      { titre: "Un tampon par visite", texte: "Coupe, couleur ou brushing : une visite, un tampon. Si vos prix varient beaucoup, réservez le tampon aux prestations de votre choix." },
      { titre: "4 à 6 tampons", texte: "Une cliente vient quelques fois par an. Au-delà de six tampons, le cadeau paraît trop loin pour compter." },
      { titre: "Une relance après 60 jours", texte: "À ajuster selon votre clientèle : plus court pour les coupes courtes, plus long pour les couleurs." },
    ],
    recompenses: [
      { idee: "Un soin profond offert", tampons: 5, pourquoi: "Il s’ajoute à la coupe et fait découvrir une prestation que la cliente reprendra peut-être." },
      { idee: "Un brushing offert", tampons: 6, pourquoi: "Une vraie valeur pour la cliente, sans offrir une coupe entière." },
      { idee: "Une remise sur la couleur", tampons: 4, pourquoi: "Pour amener vers la couleur les habituées de la coupe." },
    ],
    faq: [
      ["Est-ce que ça remplace mon logiciel de rendez-vous ?", "Non. Cumul8 s’occupe uniquement de la fidélité et ne touche pas à votre agenda. Le tampon se donne à l’encaissement, quel que soit votre outil de réservation."],
      ["Je peux souhaiter l’anniversaire de mes clientes ?", "Oui, si elles ont indiqué leur date et ajouté la carte à leur Wallet. Vous activez le message et choisissez le cadeau annoncé. La date reste privée, même pour vous."],
      ["Mes collaborateurs peuvent-ils scanner ?", "Oui. Vous les invitez depuis votre espace, et vous retirez leur accès quand vous voulez."],
      ["Coupe homme et couleur, c’est le même tampon ?", "C’est vous qui décidez ce qui donne un tampon. La règle est écrite sur la carte pour éviter les malentendus."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
  "institut-de-beaute": {
    slug: "institut-de-beaute",
    lien: "Instituts de beauté",
    exemple: "institut",
    secteur: "institut de beauté",
    titreSeo: "Carte de fidélité pour institut de beauté, sur téléphone",
    descriptionSeo: "La carte de fidélité digitale des instituts de beauté et esthéticiennes : un tampon par soin, un soin visage offert, et un rappel au bon moment. Essai 30 jours sans carte bancaire.",
    kicker: "Pour les instituts de beauté",
    titre: "La carte de fidélité digitale",
    titreAccent: "des instituts de beauté.",
    accroche: "Une cliente ravie qui oublie de revenir, ça arrive. Rappelez-lui pourquoi elle aime venir.",
    chapo: "Une carte à tampons dans le téléphone de vos clientes, sans appli : chaque soin les rapproche du cadeau, le tampon se valide en un scan, et un message part quand elles ne sont pas revenues depuis un moment.",
    carte: {
      name: "Atelier Velours", sector: "fleur", color: "#4A2440", threshold: 6, reward: "Un soin visage offert", initiale: "A", notif: "Plus que 2 soins avant votre soin visage offert. On vous attend.",
    },
    arguments: [
      { titre: "Seule en cabine ? Ça marche aussi", texte: "Votre téléphone suffit. Vous scannez la carte à la fin du soin, au moment du règlement." },
      { titre: "Discret pour vos clientes", texte: "Aucun numéro n’est demandé pour créer la carte, le prénom reste facultatif, et la carte n’affiche pas le détail des soins." },
      { titre: "Une offre pour les creux", texte: "Un après-midi vide ? Prévenez les clientes qui ont la carte dans leur Wallet, ou seulement celles qui sont proches de leur cadeau." },
    ],
    reglages: [
      { titre: "Un tampon par soin", texte: "Ou un tampon à partir d’un certain montant, si vous proposez aussi de petites prestations comme les sourcils." },
      { titre: "5 à 6 tampons", texte: "Avec un soin par mois, le cadeau arrive en moins de six mois : assez proche pour donner envie." },
      { titre: "Une relance après 45 jours", texte: "Pour l’épilation, c’est le moment où la cliente commence à y penser. Allongez pour les soins plus espacés." },
    ],
    recompenses: [
      { idee: "Un soin visage offert", tampons: 6, pourquoi: "Un vrai moment, qui peut donner envie de le reprendre ensuite." },
      { idee: "Une épilation sourcils offerte", tampons: 4, pourquoi: "Rapide pour vous, et le cadeau arrive vite." },
      { idee: "Un modelage de 15 minutes offert", tampons: 6, pourquoi: "Pour faire découvrir une prestation à ajouter au prochain rendez-vous." },
    ],
    faq: [
      ["Je travaille à domicile, est-ce adapté ?", "Oui. Vous gardez l’affiche avec le QR code dans votre mallette ou sur votre téléphone, et vous scannez la carte de la cliente avec votre smartphone."],
      ["Est-ce que je vois qui sont mes clientes ?", "Vous voyez une carte par cliente : passages, tampons, cadeaux, et son prénom si elle a choisi de le donner. Son anniversaire ne vous est jamais affiché."],
      ["Je vends aussi des produits : un tampon pour ça ?", "Si vous le souhaitez. Vous écrivez la règle vous-même, par exemple « un tampon par soin, hors produits »."],
      ["Combien de messages puis-je envoyer ?", "Une offre par jour et trois par semaine au maximum, pour ne pas lasser. Ils partent vers les clientes qui ont ajouté la carte à leur Wallet."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
  pizzeria: {
    slug: "pizzeria",
    lien: "Pizzerias",
    exemple: "pizzeria",
    secteur: "pizzeria",
    titreSeo: "Carte de fidélité pour pizzeria, sur téléphone",
    descriptionSeo: "La carte de fidélité digitale des pizzerias indépendantes : la 11e pizza offerte, sur place ou à emporter, dans le téléphone de vos clients et sans appli. Essai 30 jours sans carte bancaire.",
    kicker: "Pour les pizzerias",
    titre: "La carte de fidélité digitale",
    titreAccent: "des pizzerias.",
    accroche: "Le vendredi soir, c’est pizza. Faites en sorte que ce soit la vôtre.",
    chapo: "Une carte à tampons dans le téléphone de vos clients, sans appli : chaque pizza les rapproche de la prochaine offerte, le tampon se valide au retrait en un scan, et les absents reçoivent un petit rappel.",
    carte: {
      name: "Forno Rosso", sector: "pizza", color: "#7A1F1A", threshold: 10, reward: "La 11e pizza offerte", initiale: "F", notif: "On est vendredi ! Plus que 2 pizzas avant la prochaine offerte.",
    },
    arguments: [
      { titre: "Parfait pour l’emporté", texte: "Le client vient chercher sa commande, vous scannez sa carte sur le comptoir. Il repart avec ses pizzas et son tampon." },
      { titre: "Une raison de commander chez vous en direct", texte: "Le tampon se gagne en venant au comptoir. De quoi encourager vos clients à passer vous voir plutôt que par une plateforme." },
      { titre: "Le bon message, le bon soir", texte: "Programmez une offre jusqu’à 30 jours à l’avance : elle part le matin du jour choisi, avant que vos clients décident du dîner." },
    ],
    reglages: [
      { titre: "Un tampon par pizza ou par commande", texte: "Un scan donne un tampon. Par commande, c’est plus rapide à gérer. Si vous comptez par pizza, prévoyez un scan pour chacune." },
      { titre: "8 à 10 tampons", texte: "Dix pour des habitués de chaque semaine, huit si vos clients viennent plutôt deux fois par mois." },
      { titre: "Une relance après 30 jours", texte: "Un mois sans pizza, c’est souvent qu’une autre adresse a pris votre place." },
    ],
    recompenses: [
      { idee: "La 11e pizza offerte", tampons: 10, pourquoi: "La règle la plus claire : tout le monde la comprend sans explication." },
      { idee: "Un dessert maison offert", tampons: 6, pourquoi: "Moins coûteux, et il fait goûter ce que vos clients ne commandent jamais." },
      { idee: "Une boisson et une entrée offertes", tampons: 8, pourquoi: "Pour donner un air de fête à la commande du week-end." },
    ],
    faq: [
      ["La pizza offerte, c’est n’importe laquelle ?", "Vous l’écrivez dans les conditions, par exemple « au choix, hors pizza du mois ». Elles s’affichent sur la carte du client."],
      ["Et les commandes par téléphone ?", "Le tampon se donne au retrait, quand le client présente sa carte. Il ne peut pas être ajouté à distance par le client."],
      ["Je suis en camion à pizzas.", "Ça fonctionne aussi : votre téléphone pour scanner, l’affiche sur le comptoir. Il faut simplement une connexion internet."],
      ["Et si un client perd son téléphone ?", "À la création, il reçoit un code de récupération qui lui permet de retrouver sa carte et ses tampons."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
  burger: {
    slug: "burger",
    lien: "Burgers et snacks",
    exemple: "burger",
    secteur: "burger",
    titreSeo: "Carte de fidélité pour burger et snack, sur téléphone",
    descriptionSeo: "La carte de fidélité digitale des burgers, snacks et fast-foods indépendants : un tampon par menu, un menu offert, sans appli à télécharger. Essai 30 jours sans carte bancaire.",
    kicker: "Pour les burgers et snacks",
    titre: "La carte de fidélité digitale",
    titreAccent: "des burgers et snacks.",
    accroche: "Les grandes chaînes ont leur appli. Vous, vous avez mieux.",
    chapo: "Une carte à tampons à votre nom dans le téléphone de vos clients, sans rien télécharger : chaque menu les rapproche du prochain offert, et votre équipe valide en un scan, même en plein service.",
    carte: {
      name: "Smash Club", sector: "snack", color: "#1B1B1B", threshold: 10, reward: "Un menu offert", initiale: "S", notif: "Plus que 2 menus avant le prochain offert. Tu passes ce soir ?",
    },
    arguments: [
      { titre: "Aucune appli à faire installer", texte: "Le client scanne le QR code du comptoir pendant que sa commande se prépare. Sa carte s’ouvre tout de suite." },
      { titre: "Une équipe qui tourne", texte: "Avec le mode comptoir, une tablette suffit : chaque employé tape son code à 4 chiffres et vous savez qui a donné quel tampon." },
      { titre: "Lancer une recette", texte: "Un burger du mois ? Annoncez-le aux clients qui ont la carte dans leur Wallet, avec une notification à votre nom." },
    ],
    reglages: [
      { titre: "Un tampon par menu", texte: "Le menu plutôt que le burger seul : la règle est simple et elle encourage la commande complète." },
      { titre: "8 à 10 tampons", texte: "Pour une clientèle d’étudiants ou de bureaux qui revient chaque semaine, dix tampons vont vite." },
      { titre: "Une relance après 21 jours", texte: "Dans la restauration rapide, trois semaines sans passer, c’est déjà long." },
    ],
    recompenses: [
      { idee: "Un menu offert", tampons: 10, pourquoi: "Le cadeau le plus parlant, celui qui fait sortir la carte à chaque fois." },
      { idee: "Des frites offertes", tampons: 4, pourquoi: "Un premier cadeau rapide, pour prendre l’habitude." },
      { idee: "Un milkshake ou un dessert offert", tampons: 6, pourquoi: "Pour faire découvrir ce que vos clients oublient de commander." },
    ],
    faq: [
      ["Les commandes en livraison comptent-elles ?", "Le tampon se donne en scannant la carte, donc sur place ou au retrait. Précisez « hors livraison » dans vos conditions si besoin."],
      ["Un client peut-il se tamponner tout seul ?", "Non. Scanner l’affiche crée une carte vide, rien de plus. Seule votre équipe peut ajouter un tampon."],
      ["Ça marche pour un kebab ou un food truck ?", "Oui, tant que vous avez un téléphone avec appareil photo et une connexion internet. La règle et le cadeau s’adaptent à votre carte."],
      ["Je dois acheter une tablette ?", "Non. Le téléphone de la boutique suffit. La tablette est une option pour les équipes qui partagent le même comptoir."],
      ["Combien ça coûte ?", "30 jours d’essai sans carte bancaire, puis 19,90 € par mois sans engagement, ou 199 € par an. Rien n’est facturé automatiquement à la fin de l’essai."],
    ],
  },
};

/** Liens vers toutes les pages métier (pied de page, bas des pages métier, plan du site). */
export const LIENS_METIER = Object.values(PAGES_METIER).map((p) => ({ href: `/${p.slug}`, nom: p.lien }));
