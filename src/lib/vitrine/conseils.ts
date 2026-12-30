// Articles de conseils aux commerçants (/conseils). Règles : aucun chiffre inventé, tout calcul est présenté comme un exemple,
// et on ne décrit que des fonctions livrées. Texte simple ; les liens internes sont dans « suite ».

export type Section = { titre: string; paragraphes: string[]; points?: string[]; tableau?: { entetes: string[]; lignes: string[][] } };
export type Conseil = {
  slug: string; titre: string; titreSeo: string; description: string; chapo: string;
  publie: string; // AAAA-MM-JJ
  sections: Section[];
  suite: { href: string; nom: string }[];
};

export const CONSEILS: Conseil[] = [
  {
    slug: "carte-fidelite-papier-ou-digitale",
    titre: "Carte de fidélité papier ou digitale : que choisir ?",
    titreSeo: "Carte de fidélité papier ou digitale : que choisir ?",
    description: "Avantages, limites et coût réel de la carte papier et de la carte digitale pour un commerce indépendant. Un comparatif honnête, avec les cas où le papier suffit.",
    chapo: "Les deux reposent sur la même idée : un tampon à chaque passage, un cadeau au bout. La vraie différence se voit quand le client n’est pas dans votre boutique.",
    publie: "2026-12-23",
    sections: [
      { titre: "La réponse courte", paragraphes: [
        "Le papier suffit si vous voulez seulement dire merci à des clients qui reviennent déjà. Le digital devient intéressant dès que vous voulez savoir qui ne revient plus, et pouvoir lui faire signe.",
      ] },
      { titre: "Le comparatif", paragraphes: ["Voici ce qui change au quotidien, pour vous et pour vos clients."], tableau: {
        entetes: ["", "Carte papier", "Carte digitale"],
        lignes: [
          ["Démarrage", "Impression et tampon encreur", "Compte en ligne et affiche avec QR code"],
          ["Pour le client", "À garder dans le portefeuille", "Dans son téléphone, sans appli avec Cumul8"],
          ["Carte oubliée", "Une deuxième carte, ou un tampon perdu", "Le téléphone est rarement oublié"],
          ["Fraude", "Un tampon s’imite facilement", "Seule votre équipe peut valider"],
          ["Suivi", "Aucun", "Passages, retours, cadeaux utilisés"],
          ["Garder le contact", "Impossible", "Messages aux clients qui ont ajouté la carte à leur Wallet"],
          ["Coût", "Cartes à imprimer", "Abonnement mensuel"],
        ],
      } },
      { titre: "Quand le papier reste un bon choix", paragraphes: ["Il n’y a pas de honte à garder le papier. Il est même préférable dans certains cas."], points: [
        "Une bonne partie de votre clientèle n’a pas de smartphone.",
        "Vous n’avez pas de connexion internet fiable au comptoir.",
        "Vous n’avez ni le temps ni l’envie d’envoyer le moindre message.",
      ] },
      { titre: "Quand le digital fait la différence", paragraphes: ["Avec une carte papier, un client qui cesse de venir disparaît sans bruit. Avec une carte digitale, vous le voyez, et vous pouvez lui envoyer un rappel s’il a ajouté la carte à Apple Wallet ou Google Wallet."], points: [
        "Vos clients passent régulièrement, mais ont d’autres adresses à côté.",
        "Vous avez des creux à remplir ou des nouveautés à annoncer.",
        "Plusieurs personnes tiennent la caisse et vous voulez savoir qui a donné quoi.",
      ] },
      { titre: "Passer de l’un à l’autre sans perdre personne", paragraphes: [
        "Annoncez une date, gardez les deux systèmes pendant quelques semaines, et continuez d’honorer les cartes papier déjà commencées. Placez le QR code là où le client attend : près de la caisse, sur la vitrine, sur les tables.",
        "Le meilleur moment pour proposer la carte, c’est quand le client paie. Une phrase suffit : « Vous voulez votre premier tampon ? »",
      ] },
    ],
    suite: [{ href: "/fonctionnalites", nom: "Ce que fait la carte Cumul8" }, { href: "/conseils/quelle-recompense-carte-fidelite", nom: "Quelle récompense choisir ?" }],
  },
  {
    slug: "quelle-recompense-carte-fidelite",
    titre: "Quelle récompense offrir sur une carte de fidélité ?",
    titreSeo: "Quelle récompense pour une carte de fidélité ? Idées par métier",
    description: "Comment choisir le cadeau et le nombre de tampons d’une carte de fidélité : la méthode, un calcul simple et des idées pour café, restaurant, coiffeur, institut et boulangerie.",
    chapo: "Une bonne récompense donne envie au client, reste tenable pour vous et arrive assez vite pour qu’il y croie. Voici comment trouver la vôtre.",
    publie: "2026-12-23",
    sections: [
      { titre: "Trois questions avant de choisir", paragraphes: ["Si vous répondez oui aux trois, vous tenez votre cadeau."], points: [
        "Est-ce que le client comprend le cadeau en deux secondes ?",
        "Est-ce que vous pouvez l’offrir même un jour de rush ?",
        "Est-ce que vous seriez content que tout le monde l’utilise ?",
      ] },
      { titre: "Calculez ce que le cadeau vous coûte vraiment", paragraphes: [
        "Regardez le coût pour vous, pas le prix de vente. Divisez-le ensuite par le chiffre d’affaires d’une carte complète.",
        "Un exemple, à refaire avec vos chiffres : un café vendu 3 €, qui vous revient à 0,60 €, offert après 10 cafés payés. La carte complète représente 30 € d’achats et le cadeau vous coûte 0,60 €, soit 2 % de ce que le client a dépensé.",
      ] },
      { titre: "Combien de tampons ?", paragraphes: ["Partez de la fréquence de visite. Le cadeau doit arriver assez tôt pour rester présent dans l’esprit du client."], tableau: {
        entetes: ["Vos clients passent…", "Nombre de tampons conseillé"],
        lignes: [["Plusieurs fois par semaine", "8 à 10"], ["Une à deux fois par mois", "6 à 8"], ["Tous les deux mois", "4 à 6"]],
      } },
      { titre: "Des idées par métier", paragraphes: ["À adapter à votre carte et à vos marges."], points: [
        "Coffee shop : le 11e café offert, ou une viennoiserie avec le café.",
        "Restaurant : un dessert ou un café gourmand, qui s’ajoute au repas au lieu de le remplacer.",
        "Boulangerie : une viennoiserie, avec un tampon dès un montant d’achat.",
        "Coiffeur : un soin, qui fait découvrir une prestation.",
        "Barbier : une taille de barbe après quelques coupes.",
        "Institut de beauté : une petite prestation rapide, ou un soin visage pour les plus fidèles.",
      ] },
      { titre: "Les pièges à éviter", paragraphes: ["Ils reviennent souvent, et ils se corrigent en une minute."], points: [
        "Un cadeau trop lointain : le client abandonne avant la moitié.",
        "Une règle à rallonge : si l’équipe hésite, le client aussi.",
        "Une remise sur tout : elle habitue à payer moins cher, sans laisser de souvenir.",
        "De l’alcool en cadeau : la loi encadre strictement l’offre gratuite, préférez autre chose.",
      ] },
    ],
    suite: [{ href: "/coffee-shop", nom: "La carte à tampons d’un café ou coffee shop" }, { href: "/coiffeur", nom: "Régler la carte d’un salon de coiffure" }, { href: "/restaurant", nom: "Régler la carte d’un restaurant" }],
  },
  {
    slug: "prix-carte-fidelite-digitale",
    titre: "Combien coûte une carte de fidélité digitale ?",
    titreSeo: "Prix d’une carte de fidélité digitale : ce qu’il faut regarder",
    description: "Abonnement, installation, coût par client, matériel : les questions à poser avant de choisir une carte de fidélité digitale, et comment savoir si elle est rentable pour votre commerce.",
    chapo: "Le prix affiché ne dit pas tout. Avant de comparer deux solutions, vérifiez ce qui est compris et ce qui s’ajoute en route.",
    publie: "2026-12-23",
    sections: [
      { titre: "Les quatre coûts à vérifier", paragraphes: ["Posez ces questions à chaque prestataire, y compris à nous."], points: [
        "L’abonnement : est-il mensuel, annuel, et peut-on arrêter ?",
        "L’installation : y a-t-il des frais de mise en service ?",
        "L’usage : paie-t-on par client, par carte ou par message envoyé ?",
        "Le matériel : faut-il une tablette, un terminal ou une borne ?",
      ] },
      { titre: "Le tarif de Cumul8", paragraphes: [
        "Une seule formule : 19,90 € par mois sans engagement, ou 199 € par an, par établissement. Installation comprise, sans coût par client ni par message, et sans matériel à acheter : un smartphone suffit.",
        "L’essai dure 30 jours, sans carte bancaire. Rien n’est facturé automatiquement à la fin.",
      ] },
      { titre: "À partir de quand est-ce rentable ?", paragraphes: [
        "Faites le calcul avec votre marge, pas avec votre chiffre d’affaires. Divisez le prix mensuel par ce que vous gagnez sur une visite : vous obtenez le nombre de visites supplémentaires à trouver chaque mois.",
        "Un exemple, à refaire avec vos chiffres : si une visite vous laisse 4 € de marge, un abonnement de 19,90 € demande 5 visites de plus dans le mois. Ajoutez le coût des cadeaux que vous offrez.",
        "C’est un seuil, pas une promesse. Aucune carte ne garantit des clients en plus : elle vous donne une raison et un moyen de les faire revenir.",
      ] },
      { titre: "Et une solution gratuite ?", paragraphes: ["Certaines existent, et elles peuvent convenir. Regardez simplement ce qui les finance."], points: [
        "Le nombre de clients ou de cartes est-il limité ?",
        "Votre carte porte-t-elle votre nom, ou celui de l’application ?",
        "Vos clients voient-ils aussi les offres d’autres commerces ?",
        "Pouvez-vous récupérer vos données si vous partez ?",
      ] },
      { titre: "Comment tester sans risque", paragraphes: [
        "Essayez pendant un mois avec de vrais clients. Regardez ensuite deux chiffres : combien de cartes ont été créées, et combien de clients sont revenus un autre jour. S’ils ne bougent pas, arrêtez.",
      ] },
    ],
    suite: [{ href: "/tarifs", nom: "Voir le détail du tarif" }, { href: "/demo", nom: "Essayer la démo" }],
  },
  {
    slug: "faire-revenir-clients",
    titre: "Comment faire revenir ses clients dans un petit commerce ?",
    titreSeo: "Comment faire revenir ses clients ? 6 idées pour petits commerces",
    description: "Six gestes simples pour faire revenir les clients d’un commerce de proximité : la deuxième visite, le rappel au bon moment, les avis, les creux, et ce qu’il vaut mieux éviter.",
    chapo: "Un client content n’est pas forcément un client qui revient. Souvent, il a seulement oublié. Voici six gestes à la portée d’un petit commerce.",
    publie: "2026-12-23",
    sections: [
      { titre: "1. Visez la deuxième visite", paragraphes: ["C’est elle qui crée l’habitude. Donnez une raison de revenir dès le premier passage : un premier tampon, une nouveauté annoncée pour la semaine suivante, un conseil à suivre."] },
      { titre: "2. Rendez le prochain cadeau visible", paragraphes: ["Un client qui sait qu’il lui manque deux passages a une raison de choisir votre porte. Rappelez-le à voix haute au moment de payer : « Plus que deux et c’est offert. »"] },
      { titre: "3. Faites signe à ceux qui ne viennent plus", paragraphes: ["Définissez ce qu’est un client absent chez vous : deux ou trois semaines pour un café, deux mois pour un coiffeur. Un seul message, court et sympathique, vaut mieux que cinq promotions."] },
      { titre: "4. Remplissez les creux, pas les heures pleines", paragraphes: ["Une offre le samedi midi attire des gens qui seraient venus de toute façon. Gardez vos offres pour les moments où il y a de la place."] },
      { titre: "5. Demandez un avis, simplement", paragraphes: ["Les nouveaux clients lisent les avis avant de pousser la porte. Demandez à tous vos clients, sans trier les satisfaits, et n’offrez rien en échange : Google l’interdit."] },
      { titre: "6. Mesurez un seul chiffre", paragraphes: ["Parmi les clients venus pour la première fois ce mois-ci, combien sont revenus ? Si ce chiffre monte, vous êtes sur la bonne voie, même si le reste varie."] },
      { titre: "Ce qu’il vaut mieux éviter", paragraphes: ["Trois réflexes qui fatiguent les clients plus qu’ils ne les attirent."], points: [
        "Envoyer un message tous les jours.",
        "Promettre un cadeau et compliquer les conditions au moment de le donner.",
        "Demander un formulaire entier pour une simple carte de fidélité.",
      ] },
    ],
    suite: [{ href: "/fonctionnalites#faire-revenir", nom: "Les messages et relances de Cumul8" }, { href: "/conseils/carte-fidelite-papier-ou-digitale", nom: "Papier ou digital ?" }],
  },
];
