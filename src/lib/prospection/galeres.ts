// Messages par métier : une galère concrète, dite simplement. Des constats généraux, jamais une affirmation sur le commerce lui-même.
export const ANGLES = {
  passage: "Ils viennent une fois", oubli: "Ils espacent leurs visites", papier: "La carte papier se perd", creux: "Les heures creuses",
  livraison: "Les plateformes", concurrence: "La concurrence d'à côté", nouveaute: "Faire connaître les nouveautés",
} as const;
export type Angle = keyof typeof ANGLES;
export const ANGLE_KEYS = Object.keys(ANGLES) as Angle[];
type Pain = [constat: string, question: string];

/** Ce que Cumul8 fait vraiment pour chaque galère (messages envoyés aux seuls clients qui ont ajouté leur carte à leur Wallet). */
export const SOLUTION: Record<Angle, (reward: string) => string> = {
  passage: (r) => `Cumul8 donne une raison de revenir dès la première visite : une carte à tampons sur le téléphone du client, avec la récompense de votre choix (par exemple ${r}).`,
  oubli: () => "Avec Cumul8, vos clients gardent votre carte dans leur téléphone. Ceux qui l'ont ajoutée à Apple Wallet ou Google Wallet reçoivent un rappel automatique quand ils ne sont pas venus depuis un moment.",
  papier: () => "Cumul8 garde le principe des tampons, mais dans le téléphone de vos clients. Plus de carton oublié à la maison, et aucune application à télécharger.",
  creux: () => "Avec Cumul8, vous pouvez envoyer une offre, le jour où vous en avez besoin, aux clients qui ont ajouté votre carte à Apple Wallet ou Google Wallet.",
  livraison: (r) => `Cumul8 récompense les clients qui viennent directement chez vous : une carte à tampons sur leur téléphone, avec la récompense de votre choix (par exemple ${r}).`,
  concurrence: (r) => `Cumul8 donne à vos habitués une raison de plus de choisir votre adresse : une carte qui avance à chaque passage, avec la récompense de votre choix (par exemple ${r}).`,
  nouveaute: () => "Avec Cumul8, vous pouvez annoncer une nouveauté aux clients qui ont ajouté votre carte à Apple Wallet ou Google Wallet. Le message arrive sur leur téléphone, sans dépendre d'un algorithme.",
};

const COMMON: Record<Angle, Pain> = {
  passage: ["Beaucoup de clients aiment un endroit, puis n'y repensent plus.", "Comment donnez-vous envie de revenir après la première visite ?"],
  oubli: ["Un habitué qui vient moins souvent, ça se remarque rarement tout de suite.", "Avez-vous un moyen de faire signe à ceux que vous ne voyez plus ?"],
  papier: ["Les cartes en carton finissent souvent au fond d'un sac, ou oubliées à la maison.", "Vous utilisez une carte papier pour vos habitués ?"],
  creux: ["Certains jours, on aimerait pouvoir faire signe à ses clients pour remplir un peu.", "Comment prévenez-vous vos habitués quand c'est calme ?"],
  livraison: ["Sur les plateformes, le client commande vite, mais il reste surtout client de la plateforme.", "Avez-vous quelque chose pour l'inviter à passer directement par vous ?"],
  concurrence: ["Quand plusieurs adresses se ressemblent dans le quartier, l'habitude se joue à peu de chose.", "Qu'est-ce qui fait revenir vos habitués chez vous ?"],
  nouveaute: ["Une nouveauté postée sur Instagram n'est vue que par une partie des abonnés.", "Comment prévenez-vous vos habitués quand vous avez du nouveau ?"],
};

const PAINS: Record<string, Partial<Record<Angle, Pain>>> = {
  coffee_shop: {
    concurrence: ["Un café du matin, ça se prend vite ailleurs quand une nouvelle adresse ouvre sur le trajet.", "Qu'est-ce qui fait revenir vos habitués chez vous ?"],
    papier: ["La carte « 10e café offert » en carton, on l'a toujours oubliée le jour où il la faut.", "Vous en utilisez une au comptoir ?"],
    oubli: ["Un habitué du matin qui change de bureau ou de trajet, on ne s'en rend compte que des semaines après.", "Avez-vous un moyen de lui faire signe ?"],
    creux: ["Le matin ça défile, et l'après-midi c'est souvent plus calme.", "Avez-vous un moyen de faire revenir vos clients du matin à l'heure du goûter ?"],
  },
  matcha: {
    passage: ["Le matcha, beaucoup de gens viennent le tester une fois pour la photo.", "Comment leur donnez-vous envie d'en faire une habitude ?"],
    concurrence: ["Des adresses à matcha, il en ouvre beaucoup en ce moment.", "Qu'est-ce qui fait revenir vos clients chez vous ?"],
    nouveaute: ["Une nouvelle recette postée sur Instagram n'est vue que par une partie des abonnés.", "Comment prévenez-vous vos habitués quand vous en sortez une ?"],
  },
  bubble_tea: {
    passage: ["Les amateurs de bubble tea adorent tester chaque nouvelle adresse.", "Qu'est-ce qui leur donne envie de revenir chez vous ?"],
    papier: ["Une carte en carton dans la poche d'un étudiant, elle tient rarement jusqu'au 10e tampon.", "Vous en utilisez une ?"],
    nouveaute: ["Une nouvelle saveur, encore faut-il que les habitués le sachent.", "Comment les prévenez-vous aujourd'hui ?"],
  },
  salon_the: {
    creux: ["Un salon de thé peut être plein le week-end et bien plus calme en semaine.", "Avez-vous un moyen d'inviter vos habitués les jours tranquilles ?"],
    passage: ["Un joli goûter, on en parle à ses amis, puis on oublie d'y retourner.", "Comment donnez-vous envie de revenir ?"],
    nouveaute: ["Une pâtisserie de saison ne reste que quelques semaines en vitrine.", "Comment prévenez-vous vos habitués avant qu'elle disparaisse ?"],
  },
  boulangerie: {
    concurrence: ["Pour le pain, beaucoup de clients vont simplement à l'adresse la plus pratique ce jour-là.", "Qu'est-ce qui les fait revenir chez vous ?"],
    papier: ["Le matin, avec la file, sortir une carte en carton et la tamponner, ça ralentit tout le monde.", "Vous avez déjà une carte de fidélité ?"],
    creux: ["La fin de journée, c'est souvent le moment où il reste de belles choses en vitrine.", "Avez-vous un moyen de prévenir vos habitués ?"],
  },
  patisserie_cookies: {
    passage: ["Les gâteaux, on les achète souvent pour une occasion, puis on attend la suivante.", "Comment donnez-vous envie de passer entre deux anniversaires ?"],
    nouveaute: ["Une création de saison ne reste que quelques semaines en vitrine.", "Comment prévenez-vous vos clients avant qu'elle parte ?"],
    concurrence: ["Entre les pâtisseries, les cookies et les coffee shops, la pause sucrée a l'embarras du choix.", "Qu'est-ce qui fait revenir vos clients chez vous ?"],
  },
  sandwicherie: {
    concurrence: ["Le midi, les gens du quartier alternent souvent entre trois ou quatre adresses.", "Qu'est-ce qui les fait revenir chez vous plus souvent qu'ailleurs ?"],
    papier: ["Au rush du midi, personne n'a envie de chercher une carte en carton au fond d'un sac.", "Comment récompensez-vous vos habitués aujourd'hui ?"],
    oubli: ["Un client du midi qui passe en télétravail, on le perd sans le savoir.", "Avez-vous un moyen de lui faire signe ?"],
  },
  fast_food: {
    concurrence: ["Le midi, les clients comparent vite : même rue, mêmes prix.", "Qu'est-ce qui les fait revenir chez vous ?"],
    livraison: ["Avec les plateformes, la commission part à chaque commande et le client reste le leur.", "Avez-vous quelque chose pour l'inviter à venir directement chez vous ?"],
    passage: ["En restauration rapide, beaucoup de clients passent une fois, au hasard du trajet.", "Comment leur donnez-vous une raison de revenir ?"],
  },
  kebab: {
    concurrence: ["Des kebabs, il y en a souvent plusieurs dans le même quartier, à des prix proches.", "Qu'est-ce qui fait revenir vos habitués chez vous ?"],
    livraison: ["Sur les plateformes, la commission part à chaque commande et le client reste le leur.", "Avez-vous quelque chose pour le faire venir directement au comptoir ?"],
    papier: ["Une carte en carton et de la sauce, ça fait rarement bon ménage.", "Vous avez déjà essayé une carte de fidélité ?"],
  },
  tacos: {
    concurrence: ["Pour un tacos, les jeunes du quartier ont souvent le choix entre plusieurs adresses.", "Qu'est-ce qui les fait revenir chez vous ?"],
    livraison: ["Sur les plateformes, la commission part à chaque commande et le client reste le leur.", "Avez-vous quelque chose pour le faire venir directement chez vous ?"],
    creux: ["Entre le rush du midi et celui du soir, l'après-midi peut sembler long.", "Avez-vous un moyen de faire signe à vos habitués ?"],
  },
  smash_burger: {
    passage: ["Un bon smash burger, on le teste, on le poste, puis on file tester le suivant.", "Comment donnez-vous envie de revenir chez vous ?"],
    concurrence: ["Des smash burgers, il en ouvre partout en ce moment.", "Qu'est-ce qui fait revenir vos clients chez vous ?"],
    livraison: ["Sur les plateformes, la commission part à chaque commande et le client reste le leur.", "Avez-vous quelque chose pour l'inviter à venir directement chez vous ?"],
  },
  pizzeria: {
    livraison: ["Le vendredi soir, beaucoup de clients ouvrent une plateforme avant de penser à leur pizzeria.", "Avez-vous quelque chose pour les inviter à commander directement chez vous ?"],
    oubli: ["Un mois sans pizza, c'est parfois qu'une autre adresse a pris l'habitude.", "Avez-vous un moyen de faire signe aux clients que vous ne voyez plus ?"],
    papier: ["La carte « 10e pizza offerte » en carton, elle est rarement là le soir où il la faut.", "Vous en utilisez une ?"],
    creux: ["Le week-end ça tourne, et le mardi soir c'est souvent une autre histoire.", "Comment faites-vous venir vos habitués les soirs calmes ?"],
  },
  sushi: {
    livraison: ["Les sushis se commandent beaucoup sur les plateformes, avec une commission à chaque fois.", "Avez-vous quelque chose pour inviter vos clients à commander directement chez vous ?"],
    concurrence: ["Pour des sushis, les clients comparent souvent plusieurs adresses avant de choisir.", "Qu'est-ce qui fait revenir vos habitués chez vous ?"],
    oubli: ["Un client qui commandait chaque semaine peut disparaître sans un mot.", "Avez-vous un moyen de lui faire signe ?"],
  },
  brunch: {
    creux: ["Pour un brunch, le dimanche affiche vite complet et la semaine reste plus calme.", "Avez-vous un moyen d'inviter vos clients du week-end à passer en semaine ?"],
    passage: ["Un brunch, on aime en tester un nouveau à chaque fois.", "Comment donnez-vous envie de revenir chez vous ?"],
    nouveaute: ["Une nouvelle carte de saison, encore faut-il que vos clients le sachent.", "Comment les prévenez-vous aujourd'hui ?"],
  },
  restaurant: {
    passage: ["Un très bon repas, on le recommande, puis on part découvrir une autre table.", "Comment donnez-vous envie de revenir ?"],
    creux: ["Le samedi soir se remplit souvent tout seul, le mardi beaucoup moins.", "Avez-vous un moyen d'inviter vos habitués les soirs calmes ?"],
    concurrence: ["Le midi, les clients du quartier tournent souvent entre plusieurs tables.", "Qu'est-ce qui les fait revenir chez vous ?"],
    oubli: ["Une table d'habitués qu'on ne voit plus, on y pense souvent des mois après.", "Avez-vous un moyen de leur faire signe ?"],
  },
  bar: {
    creux: ["Le vendredi se remplit souvent tout seul, le début de semaine beaucoup moins.", "Comment faites-vous venir vos habitués les soirs calmes ?"],
    nouveaute: ["Un concert ou une soirée à thème, tout se joue sur le nombre de gens au courant.", "Comment prévenez-vous vos habitués ?"],
    concurrence: ["Le soir, un groupe choisit souvent son bar au dernier moment.", "Qu'est-ce qui fait revenir vos habitués chez vous ?"],
  },
  barbershop: {
    oubli: ["Un client qui passe de trois à cinq semaines entre deux coupes, ça fait plusieurs visites de moins dans l'année.", "Avez-vous un moyen de lui rappeler que c'est le moment ?"],
    concurrence: ["Des barbers, il en ouvre souvent un nouveau dans la rue d'à côté.", "Qu'est-ce qui fait revenir vos clients chez vous ?"],
    creux: ["Le samedi c'est complet, le mardi il reste souvent des fauteuils vides.", "Comment prévenez-vous vos habitués quand il y a de la place ?"],
  },
  coiffeur: {
    oubli: ["Entre deux rendez-vous, une cliente repousse d'une semaine, puis d'un mois.", "Avez-vous un moyen de lui faire signe au bon moment ?"],
    passage: ["Une première coupe réussie ne garantit pas toujours le deuxième rendez-vous.", "Comment donnez-vous envie de revenir ?"],
    creux: ["Le samedi c'est complet, et en semaine il reste souvent des créneaux.", "Comment prévenez-vous vos clientes quand il y a de la place ?"],
  },
  onglerie: {
    oubli: ["Un remplissage qu'on repousse, et la cliente finit parfois par tout retirer.", "Avez-vous un moyen de lui rappeler que c'est le moment ?"],
    concurrence: ["Pour les ongles, une promo dans la rue d'à côté suffit parfois à faire changer d'adresse.", "Qu'est-ce qui fait revenir vos clientes chez vous ?"],
    creux: ["Un rendez-vous annulé au dernier moment, c'est un créneau difficile à remplir.", "Comment prévenez-vous vos habituées quand une place se libère ?"],
  },
  institut: {
    oubli: ["Une cliente ravie de son soin oublie souvent de reprendre rendez-vous.", "Avez-vous un moyen de lui faire signe au bon moment ?"],
    passage: ["Beaucoup de clientes découvrent un institut avec un bon cadeau, puis ne reviennent pas.", "Comment leur donnez-vous envie de revenir ?"],
    creux: ["Un créneau vide en semaine ne se rattrape pas.", "Comment prévenez-vous vos habituées quand il y a de la place ?"],
  },
  lavage: {
    oubli: ["Une voiture, on se dit qu'on la lavera le week-end prochain, puis le suivant.", "Avez-vous un moyen de rappeler à vos clients que c'est le moment ?"],
    papier: ["La carte en carton finit au fond de la boîte à gants, quand on la retrouve.", "Vous en utilisez une ?"],
    creux: ["Dès qu'il fait beau il y a la queue, et le reste du temps c'est plus calme.", "Comment faites-vous signe à vos habitués les jours creux ?"],
  },
  padel: {
    creux: ["Le soir les terrains sont pris d'assaut, et en journée il en reste souvent de libres.", "Comment prévenez-vous vos joueurs réguliers ?"],
    concurrence: ["Des clubs de padel, il en ouvre beaucoup en ce moment.", "Qu'est-ce qui fait revenir vos joueurs chez vous ?"],
    passage: ["Beaucoup de joueurs viennent essayer une fois avec des amis.", "Comment leur donnez-vous envie de réserver à nouveau ?"],
  },
};

/** Galères proposées pour un métier, les plus parlantes d'abord. */
export const anglesFor = (activity: string): Angle[] => (PAINS[activity] ? (Object.keys(PAINS[activity]) as Angle[]) : ["passage", "oubli", "papier"]);
export const painOf = (activity: string, angle: Angle): Pain => PAINS[activity]?.[angle] ?? COMMON[angle];
