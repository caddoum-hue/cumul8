# État du projet Cumul8

Dernière mise à jour : 15/12/2026 vers 9 h (Paris). Tranches 1, 2 et 3 sur `main`. **En ligne** sur Vercel + Supabase (plans gratuits), voir « Mise en ligne » ci-dessous.
Destiné à Kader et à la revue produit. Aucun secret ni donnée personnelle dans ce fichier.

## Reprise des cartes papier (29/12/2026)

- Au comptoir (gérant, employé, tablette), « Reprendre sa carte papier » ajoute d'un coup les tampons que le client avait sur sa carte papier. Une fois par client, au plus le nombre de tampons de la carte moins un.
- Ce n'est pas un passage : ni statistiques, ni délai entre deux tampons. Annulable par le gérant dans Statistiques, bouton masquable dans Paramètres.
- Migration `20261229040000_reprise_carte_papier.sql`, **à appliquer AVANT le déploiement** (compatible avec le site déjà en ligne). Tests : `tests/db/reprise-papier.test.ts`, `tests/e2e/reprise-papier.spec.ts`.

## Centre de contrôle de Kader (29/12/2026)

- `/controle`, réservé à l'administrateur (vérification en deux étapes) : « À traiter », grands menus Prospection, Suivi des prospects, Commerciaux, Acquisition, Admin, et raccourcis vers les outils externes.
- Le menu reste affiché sur `/sales` et `/admin` pour l'administrateur ; un commercial garde l'espace Sales habituel.
- Sources d'acquisition et test A/B déplacés de `/admin` vers `/controle/acquisition` ; rôles commerciaux vers `/controle/commerciaux`.
- Aucune migration, aucune nouvelle donnée : uniquement les fonctions existantes. Tests : `tests/e2e/admin.spec.ts`.

## Prénom facultatif à la création de la carte (27/12/2026)

- Après « Créer ma carte », le client peut donner son prénom ou toucher « Passer » (`src/app/e/[slug]/FirstNameStep.tsx`), puis voit son code de récupération. Le gérant voit le prénom dans « Mes clients » et la fiche client, jamais l'anniversaire.
- Migration `20261227200000_prenom_client.sql`, **à appliquer AVANT le déploiement** (compatible avec le site déjà en ligne). Un prénom donné avant cette date reste caché au gérant (`first_name_shared_at` vide), sauf nouvel accord du client.
- Site, CGV, confidentialité et guide en ligne accordés. Tests : `tests/db/relances.test.ts`, `tests/e2e/prenom.spec.ts`.

## Refonte de l'espace commerçant (23/12/2026)

- **Navigation** : menu latéral sur ordinateur, barre du bas sur téléphone avec le scanner au centre et un tiroir « Plus ». Une page par rubrique sous `/manager/[id]/` : `carte`, `clients`, `recompenses`, `campagnes`, `statistiques`, `affiche`, `equipe`, `comptoir`, `abonnement`, `parametres`, `aide`. Un gérant avec un seul commerce arrive droit sur son tableau de bord, un employé sur le scanner. Les anciennes ancres (`#messages`, `#abonnement`…) redirigent.
- **Tableau de bord** : uniquement des données réelles (`owner_home`, migration `20261224090000_espace_commercant.sql`, à appliquer AVANT le déploiement ; sans elle, un message remplace les chiffres et le scanner marche).
- **Démarrage** : 7 étapes cochées seules (`src/lib/demarrage.ts`), masquées après le premier tampon. **Bandeau d'essai** : `src/lib/essai.ts`, jamais sur le scanner.
- **Abonnement** : prix inchangés, date et montant du premier prélèvement affichés, possibilité de se réabonner après résiliation. Premier prélèvement à la fin de l'essai (validé par Kader le 23/12) : `docs/STRIPE.md`.
- Boîtes du navigateur remplacées par de vraies fenêtres (`src/components/espace/Confirmer.tsx`). Styles : `src/app/manager/espace.css` (classes `g-`).
- `/guide`, guide PDF et emails accordés aux nouveaux menus. Tests : `tests/unit/essai.test.ts`, `tests/unit/demarrage.test.ts`, `tests/db/espace-commercant.test.ts`, `tests/e2e/espace.spec.ts`.
- Limite connue, antérieure : les exports CSV s'arrêtent à 1 000 lignes.

## Accueil du nouveau gérant (23/12/2026)

- Email de confirmation : annonce un deuxième email et renvoie vers `/guide` (modèle à coller dans Supabase).
- Email de bienvenue dès l'adresse confirmée : 5 étapes, lien du guide, guide PDF joint (`public/guide-de-demarrage-cumul8.pdf`, 8 pages, refait avec les écrans actuels). Jamais envoyé à un employé invité.
- Relance unique 2 jours après l'inscription si le commerce n'est pas créé, pas activé ou sans aucun tampon (migration `20261223170000_relance_demarrage.sql`).
- (Remplacé par la refonte ci-dessus) Accueil : bloc « Vos 5 étapes » jusqu'au premier tampon (calcul dans `src/lib/demarrage.ts`, affichage `src/components/Etapes.tsx`), bouton « S'abonner » à côté de la fin d'essai, page `/manager/[id]/abonnement` (cible des emails de fin d'essai, connexion comprise).
- Corrigé : image manquante dans l'email J0 de fin d'essai.

## Tranche 11 : lot P1 (20/12/2026, même PR 27, NON fusionnée)

- **Aujourd'hui** (en haut de la vue d'ensemble) : tampons du jour, comparaison avec le même jour de la semaine (jusqu'à 8 semaines d'historique), nouvelles cartes, cadeaux, 4 actions au plus (proches du cadeau, absents, cadeaux oubliés, anniversaires).
- **Espace Clients** (`/manager/[id]/clients`) : liste filtrée par groupe (nouveaux, réguliers, absents, proches du cadeau, cadeau à récupérer), 50 par page, fiche client (historique, messages reçus, Wallet). Aucun prénom ni anniversaire montré au commerçant.
- **Messages programmés** : promo « un autre jour » (demain à +30 j), partie le matin (9 h Paris, avec la tâche quotidienne de 10 h), annulable ; quotas 1/jour, 3/semaine comptés sur le jour d'envoi ; groupe calculé le jour de l'envoi.
- **Kit de diffusion** (`/manager/[id]/affiche`) : affiche A5, A4, A6, chevalet papier (A4 paysage plié), visuels PNG story 1080×1920 et publication 1080×1080 avec QR (`/manager/[id]/affiche/visuel.png`). Rien de physique vendu.
- **Mode comptoir** (`/manager/[id]/comptoir` côté gérant, `/comptoir` sur la tablette) : codes employés (prénom + 4 chiffres, sans compte), appairage de la tablette par code à usage unique (10 min) ou « cet appareil » (déconnecte le gérant), jeton d'appareil en cookie httpOnly limité à `/comptoir`, 5 codes faux = tablette bloquée 10 min, attribution de chaque tampon/cadeau (`counter_actions`), pas de dérogation au délai depuis la tablette, tablette déliable par le gérant ou par elle-même. Le registre reste immuable (auteur = gérant qui a relié la tablette). Les comptes employés par email ne changent pas.
- Refactor : `staff_lookup`/`staff_add_stamp`/`staff_redeem_reward` passent par `private.lookup_core`/`stamp_core`/`redeem_core` (même comportement, tests existants verts).
- Migrations : `20261220100000_lot_p1.sql`, `20261220110000_mode_comptoir.sql` (à appliquer en prod avant le déploiement, après les précédentes).
- Tests : `tests/db/lot-p1.test.ts`, `tests/db/comptoir.test.ts`, `tests/e2e/lot-p1.spec.ts` (captures dans `/mnt/project-files/cumul8/03-captures/lot-p1/`).

## Tranche 10 : relances, groupes, avis Google, anniversaire, proximité (19/12/2026, PR ouverte, NON fusionnée)

- Issue de l'étude mission B (`/mnt/project-files/cumul8/01-projet/etude-mission-b/`). À fusionner **en même temps que la refonte du site** (décision de Kader : rien en production avant que tout soit prêt).
- **Relances** : bienvenue (le matin qui suit l'ajout au Wallet, une fois), « plus qu'un tampon » (juste après le tampon, cartes de 3 tampons et plus), anniversaire (désactivé par défaut, cadeau annoncé réglable). Bienvenue et « plus qu'un tampon » activées par défaut, désactivables.
- **Promo ciblée** : tous, nouveaux (< 30 j), réguliers (3 passages ou plus en 30 j), absents (> 30 j), proches du cadeau (1-2 tampons), cadeau à récupérer. Destinataires figés à l'envoi. Mêmes quotas qu'avant.
- **Suivi** : clients revenus (au moins un tampon) dans les 7 jours après chaque promo et pour les messages automatiques.
- **Avis Google** : lien saisi par le gérant (adresses Google uniquement), bouton sur la carte web après un premier passage, au dos du pass Apple, dans les liens Google. Jamais récompensé ni conditionné.
- **Prénom + anniversaire** : facultatifs, donnés par le client depuis sa carte avec case de consentement, supprimables, jamais l'année, invisibles pour le gérant (il ne voit que le nombre). Politique de confidentialité et CGV mises à jour.
- **Proximité** : adresse du commerce géocodée par le service public IGN (data.geopf.fr, gratuit, sans clé), écrite dans le pass Apple (`locations` + texte) et l'objet Google (`merchantLocations`). Une adresse par établissement (maximum 10 chez Apple et Google). Affichage décidé par le téléphone, jamais garanti ; Cumul8 ne connaît pas la position du client.
- Preuves : 147/147 tests unitaires et base (dont `tests/db/relances.test.ts`, 8 tests), 16/16 parcours navigateur (dont `tests/e2e/relances.spec.ts`, iPhone 13 émulé, sans débordement), typage, lint, build. Captures : `/mnt/project-files/cumul8/03-captures/relances/`.
- Non testé ici : géocodage réel (service IGN injoignable depuis l'environnement de travail), notifications sur vrais iPhone/Android.
- **Mise en production** : appliquer `20261220090000_relances_clients.sql` (éditeur SQL Supabase, puis inscrire la version) AVANT ou EN MÊME TEMPS que le déploiement. Sans elle, la page gérant ne charge pas les messages et la carte client masque simplement le bloc anniversaire.

## Refonte visuelle (13/12/2026, version 2)
- **Identité officielle de Kader** : écureuil bleu roi `#034BDB` qui tient un gland orange `#FF6542`, logotype « cumul8 » avec un 8 orange. Fichiers d'origine : `/mnt/project-files/cumul8/marque/`. Dans le dépôt (`public/marque/`) : `logo-sombre.png` (lettres bleu nuit, pour fond clair, recoloré à partir de l'original), `logo-clair.png` (original, lettres blanches, pour fond bleu), mascotte en trois poses (`mascotte-salut`, `mascotte-fete`, `mascotte-dodo`), icône d'app (`src/app/icon.png`, `apple-icon.png`, `favicon.ico`).
- **Palette** : bleu roi (boutons, liens), bleu nuit `#0B1840` (texte), orange gland (accents, CTA de démo), fond `#F6F8FD`. Police Geist auto-hébergée (aucun appel à Google Fonts).
- **Référence concurrente étudiée** : Orion Loyalty (orionloyalty.com), 9,99 €/mois avec engagement 12 mois ou 14,99 € sans, Apple et Google Wallet, rappels géolocalisés, jeux. Cumul8 n'a pas encore de Wallet.
- **Landing** : hero bleu avec la mascotte qui salue au-dessus d'un éventail de cartes aux couleurs de commerces fictifs, bandeau de réassurance, 3 étapes illustrées en HTML, démo interactive dans un téléphone, atouts, comparatif carte papier / Cumul8, simulateur, tarifs, FAQ, demande de démo en visio, appel final avec la mascotte en fête.
- **Carte client** : carte façon portefeuille (Wallet) aux couleurs du commerce, tampons en pictogrammes du métier (tasse, burger, croissant, ciseaux, couverts, étoile), dernier tampon en cadeau, QR intégré à la carte. Mascotte : endormie quand la carte est vide, en fête quand un cadeau est disponible, qui salue sur la page d'accueil de l'établissement. Écran vendeur : mascotte en fête au cadeau débloqué. Affiche A5 : mascotte et logo officiels.
- **Plus aucune mention de Toulouse** sur le site (vente à distance, acquisition réseaux sociaux et organique). Ville vide par défaut à la création d'un établissement.
- **Aucune logique métier modifiée.** Vérifié : typage, lint, 41/41 tests unitaires et en base, 5/5 parcours navigateur, build de production.
- Captures avant/après : `/mnt/project-files/cumul8/captures/avant-apres/` (anciennes captures dans `captures/avant/`).
- Non modifié : la couleur par défaut d'un nouvel établissement reste le bleu nuit `#0B1B3F` (valeur en base, changeable par le gérant). Pages Admin et Sales : nouveau style global, mise en page inchangée.
- PR 1 fusionnée et en ligne sur getcumul8.com (13/12).

## Landing v3 : structure inspirée d’Orion Loyalty, simulateur qui rassure (13/12/2026)

- Kader : on ne demande pas au commerçant de prédire le futur, c’est Cumul8 qui donne la projection et rassure. Le simulateur ne demande que le métier, les clients par jour et le ticket moyen ; Cumul8 affiche sa projection prudente (habitués : 1 passage de plus toutes les 20 visites), le seuil de rentabilité, la valeur d’un habitué, puis la réassurance (30 jours sans CB, pas de passage automatique en payant, sans engagement). Glands retirés, écureuil gardé. Hypothèses ajustables dans « Ajuster nos hypothèses ».
- Landing réordonnée sur la logique d’Orion (accroche + 2 boutons « Créer ma carte » / « Essayer la démo », 3 étapes, vitrine des métiers, démo, simulateur, atouts, tarifs, FAQ, appel final), avec nos textes et notre identité. Navigation : Comment ça marche, Métiers, Démo, Simulateur, Tarifs, Questions.
- Preuves : 76/76 tests, e2e 5/5, build OK, audit mobile sans débordement. Captures : /mnt/project-files/cumul8/captures/v3/.

## Simulateur v2 : fidélisation (13/12/2026)

- Message validé par Kader : on vend la fidélisation (garder ses habitués, les faire revenir plus souvent, transformer un client de passage en habitué), pas l’acquisition. La concurrence reste citée comme menace sur les habitués.
- Questions posées comme le commerçant pense : clients par jour, ticket moyen, part d’habitués. Trois scénarios (+5, +10, +15 % de passages des habitués), le prudent par défaut. En titre : le gain mensuel, puis « Cumul8 est payé dès N {unités} de plus par jour/semaine », puis la valeur d’un habitué qui part et le nombre d’habitués à garder pour payer l’année.
- Hypothèses : cadeaux utilisés une fois sur deux (l’étude de référence, carte de lavage auto, donne 19 à 34 % de cartes complétées en 9 mois) ; seuils de tampons calés sur le rythme de visite de chaque métier (coiffeur 5, Observatoire Fiducial coiffure 2025 : 6,4 visites par an, ticket 42 €). 16 profils dont « Autre commerce ». Test unitaire : gain positif pour chaque métier dès le scénario prudent.
- Mobile : grille de métiers visible d’un coup, barre de gain collée en bas pendant la saisie, bouton « Lancer ma carte de fidélité » sous le résultat. L’écureuil accompagne le résultat et amasse un gland par tranche de 50 € par mois.

## Simulateur par métier et passage mobile (13/12/2026)

- Simulateur de la landing (et de Sales) refait : on choisit d’abord son commerce parmi 15 métiers (coffee shop, boulangerie, snack/kebab, pizzeria, restaurant, food truck, bubble tea/glacier, coiffeur, barbier, onglerie, institut, fleuriste, caviste, épicerie/primeur, pressing). Chaque métier a ses chiffres de départ prudents, son vocabulaire (cafés, coupes, poses…), son cadeau type et une phrase sur son problème. Résultat en gros : gain net par mois et par an ; formules cachées, réglages fins repliés. Profils dans `src/lib/metiers.ts`, calcul inchangé (`src/lib/calculator.ts`).
- Mobile : audit de toutes les pages sur iPhone 13 (accueil, page commerce, carte, connexion, Manager, affiche, scanner). Corrigés : FAQ qui restait sur deux colonnes, affiche A5 plus large que l’écran (réduite à l’écran, impression inchangée), tableau des derniers mouvements qui débordait. La capture (`CAPTURES=1`) vérifie désormais qu’aucun élément ne dépasse la largeur du téléphone.
- Preuves : tsc, lint, 73/73 tests unitaires et base (dont un test par métier : gain positif, hypothèse prudente), e2e 5/5, build OK. Captures mobiles : /mnt/project-files/cumul8/captures/mobile/.

## Mise en ligne (13/12/2026)
- **Supabase** : organisation « Cumul8 » (plan Free), projet `cumul8-pilote`, région Paris (eu-west-3). Les 6 migrations sont appliquées (18 tables, RLS sur toutes) et inscrites dans l'historique des migrations : un futur `supabase db push` n'appliquera que les nouvelles.
- **Auth** : confirmation d'email obligatoire, mot de passe de 10 caractères minimum, Site URL `https://getcumul8.com`, redirections autorisées `https://getcumul8.com/**` et `https://www.getcumul8.com/**`.
- **Vercel** : projet `cumul8` (plan Hobby), déployé depuis `main`, adresse `https://cumul8.vercel.app`. Variables : URL Supabase, clé publique (publishable), `NEXT_PUBLIC_SITE_URL=https://getcumul8.com`. Aucune clé secrète.
- **Domaine** : `getcumul8.com` (Namecheap). DNS : A `@` → Vercel, CNAME `www` → Vercel ; `www` redirige vers `getcumul8.com`. Messagerie Namecheap Private Email laissée telle quelle.
- **Emails** (14/12) : SMTP Resend branché dans Supabase, expéditeur `Cumul8 <no-reply@notif.getcumul8.com>` (domaine vérifié, région Irlande, DNS Namecheap). Modèles Cumul8 (inscription, mot de passe oublié) en place. Testé : inscription réelle, email reçu dans la boîte de réception Gmail (pas en spam), lien qui ouvre `/manager`. Plafond : 30 emails/heure côté Supabase, 100/jour et 3 000/mois côté Resend gratuit.
- **Reste à faire avant de vrais commerçants** : plans payants (Supabase Pro pour les sauvegardes, Vercel Pro pour l'usage commercial) sur accord de Kader, test de restauration, tests sur vrais téléphones.

## Tranche 1 : parcours inscription → carte → scan → tampon → cadeau → utilisation

### Ce qui fonctionne (en local)
- Compte gérant : inscription avec email vérifié, connexion, mot de passe oublié, déconnexion.
- Établissement : création, programme (achat éligible, seuil, cadeau, conditions) versionné, activation qui démarre l'essai de 30 jours.
- Équipe : invitation d'un employé (lien à usage unique, 7 jours, lié à l'email), révocation.
- Carte client sans compte : page de l'établissement via QR public, création de carte (0 tampon), QR individuel renouvelé, progression en direct, cadeaux disponibles, code manuel de secours, lien privé, code de récupération, conseils « écran d'accueil ».
- Comptoir : scanner caméra (BarcodeDetector ou jsQR), code à 6 chiffres, confirmation de l'achat, tampon, cadeau débloqué au seuil avec surplus conservé, remise du cadeau confirmée, message clair en cas de coupure réseau et nouvelle tentative sans double crédit.
- Gérant : derniers mouvements, annulation motivée (écriture compensatoire), dérogation au délai anti double scan, affiche A5 imprimable avec QR public.

### Preuves
| Vérification | Résultat |
|---|---|
| Migrations depuis une base vide (`supabase db reset`) | OK |
| Tests en base (`tests/db`, 18 tests) | 18/18 OK |
| Tests unitaires (`tests/unit`, 4 tests) | 4/4 OK |
| Parcours navigateur Chrome (`tests/e2e`, 2 tests) | 2/2 OK |
| Typage strict (`tsc`), lint (`eslint`), build de production | OK |

Couvert par les tests en base : deux commerces distincts, visiteur anonyme, employé, employé révoqué, rôle falsifié (`is_platform_admin`, auto-ajout comme gérant), écriture directe dans le registre, accès croisés, QR public qui ne crédite jamais, double clic (même clé), 5 scans concurrents au seuil (un seul cadeau, surplus 4), 3 utilisations concurrentes d'un cadeau (une seule réussit), délai et dérogation, annulation et double annulation, annulation bloquée après cadeau utilisé, registre immuable, invitation rejouée, expirée ou pour un autre email, récupération (anciens secrets et QR révoqués), code manuel et limite d'essais, QR expiré, verrouillage du programme, fin d'essai, établissement désactivé, secrets jamais en clair.

Couvert par les tests navigateur (tranche 1) : inscription avec lien reçu par email, création et activation, affiche, carte sur iPhone émulé, cookie httpOnly, tampon par code manuel avec mise à jour en direct chez le client, coupure réseau puis nouvelle tentative (3 tampons enregistrés au total, pas 4), cadeau débloqué puis remis, récupération sur un autre téléphone émulé et révocation de l'ancien. Scanner caméra avec caméra simulée : carte affichée 0,25 s après ouverture du scanner ; QR de l'affiche refusé.

Captures (émulation, pas de vrai téléphone) : `/mnt/project-files/cumul8/captures/`.

### Limites connues
- **Rien n'est testé sur un vrai iPhone ou Android** : uniquement émulation Chrome. À faire avant le pilote, en HTTPS.
- Pas d'envoi d'email en dehors du serveur de test local (SMTP réel à configurer). Les invitations se transmettent par lien.
- Récupération par email vérifié : non livrée (le code de récupération et le lien privé sont disponibles).
- Tableau de bord Manager limité à trois compteurs ; indicateurs de deuxième visite à faire (tranche 2).
- Pas encore : landing complète, démo interactive, calculateur, Sales, Admin, Stripe, Wallets, export CSV, logo du commerce, documents juridiques, procédure de sauvegarde et restauration.
- Pas de MFA admin (pas d'espace Admin pour l'instant ; `is_platform_admin` n'est modifiable qu'en base).

### Bloquants pour le pilote du 14/12
1. Hébergement HTTPS et Supabase UE : **fait** le 13/12 en plans gratuits. Passage en Vercel Pro (usage commercial) à décider par Kader.
2. Sauvegardes : Supabase Pro (25 $/mois, sauvegardes quotidiennes) ou sauvegarde scriptée à mettre en place et à tester (restauration).
3. Test du parcours sur iPhone Safari et Android Chrome réels.
4. Domaine et SMTP vérifié avant tout email envoyé à un commerçant réel.

## Tranche 2 : landing, calculateur, Manager

### Ce qui fonctionne (en local)
- Landing (`/`) : titre et textes du cahier des charges, carte de démo interactive (café 6/8, snack, barbier) sans effet en production, trois étapes illustrées par de vraies captures de l'interface, bénéfices, calculateur, prix mensuel et annuel (centralisés en centimes), FAQ (matériel, connexion, carte perdue, récupération, conditions, fin d'essai, résiliation, données), formulaire de demande de démo enregistré en base (non attribué, pour Admin/Sales).
- SEO : métadonnées et partage, `robots.txt` et `sitemap.xml` (pages privées et cartes exclues), en-têtes `noindex` et `no-store` sur les pages privées. Aucun traceur.
- Calculateur commun (`src/lib/calculator.ts`) : formules exactes du cahier des charges, validation des entrées, pertes affichées, mention « Simulation, aucune hausse garantie ».
- Tableau de bord gérant filtré par période (dates Europe/Paris) : cartes créées, premières validations, cartes revenues un autre jour, tampons (et annulations), cadeaux gagnés et utilisés, taux de deuxième visite à 30 jours par cohorte ou « Recul insuffisant ». Définitions affichées. Aucun chiffre d'affaires déduit des tampons.
- Export CSV des cartes et des mouvements (gérant uniquement), protégé contre l'interprétation de formules.

### Preuves
| Vérification | Résultat |
|---|---|
| Tests unitaires + base (31 tests) | 31/31 OK |
| Test obligatoire du calculateur (120 € ; 21,50 € ; 18,60 € ; 11 achats ; X=0 → −39,90 €) | OK (unitaire et navigateur) |
| Deuxième visite à 30 jours : passage de minuit et changement de mois à l'heure de Paris | OK |
| Parcours navigateur Chrome (4 tests) | 4/4 OK |

### Limites
- Pas de mentions légales ni politique de confidentialité (textes à rédiger et faire valider) : le pied de page l'indique.
- La demande de démo n'envoie pas d'email ; elle sera visible dans l'espace Admin (tranche 3).
- Mode pilote, préproduction : en attente des comptes d'hébergement.

## Tranche 3 : Admin, Sales, Stripe test, documents

### Ce qui fonctionne (en local)
- **Admin** (`/admin`) : invisible sans drapeau administrateur (404), vérification en deux étapes obligatoire (TOTP), compteurs séparés (pilotes en essai, essais terminés, abonnés, impayés, résiliations, désactivés, non activés, MRR HT, encaissé net), commerces avec désactivation et réactivation motivées et journalisées sans effacement, demandes de démo distribuées aux commerciaux, gestion des commerciaux. Aucun accès aux cartes des clients finaux.
- **Sales** (`/sales`) : prospects propres à chaque commercial, pipeline (à contacter, démo, pilote, payant vérifié, perdu), refus de contact qui efface les coordonnées, attribution verrouillée au passage en pilote, litiges par Admin avec historique, calculateur intégré. Commissions : barème non activé (contrat non validé).
- **Stripe** : webhook signé (corps brut), déduplication, événements en retard ignorés, impayé, changement de formule, résiliation, paiement et remboursement enregistrés, MRR. Bouton de souscription et portail client prêts mais **masqués pendant le pilote** (`BILLING_ENABLED`).
- **Documents** : `docs/DEPLOIEMENT.md`, `docs/ADMIN.md`, `docs/STRIPE.md`, `docs/SAUVEGARDE.md`, `docs/GUIDE-VENDEUR.md`, `docs/SCRIPT-DEMO-60S.md`, `docs/SUIVI-PILOTES.md`.

### Preuves
| Vérification | Résultat |
|---|---|
| Tests unitaires + base (41 tests, dont Admin/Sales 6 et Stripe 4) | 41/41 OK |
| Parcours navigateur Chrome (5 tests, dont MFA Admin et Sales) | 5/5 OK |
| Typage, lint, build | OK |

### Limites
- Stripe : **aucun appel réel** n'a été fait (pas de compte) ; seules les signatures locales sont testées. Checkout et portail non testés.
- Procédure de sauvegarde et restauration écrite mais **non exécutée** (pas de projet de production).
- Pas de lien d'invitation commercial, pas de démo personnalisable dans Sales, pas d'export CSV Admin.
- Textes juridiques (CGV B2B, mentions légales, confidentialité, sous-traitance) non rédigés.
- Wallets Apple/Google : voir tranche 4.

## Tranche 4 : Apple Wallet et Google Wallet (13/12/2026)

### Ce qui fonctionne (en local)
- Boutons « Ajouter à Apple Wallet » et « Ajouter à Google Wallet » sur la carte web. Chacun s'affiche seulement si sa plateforme est entièrement configurée, et seulement sur le bon téléphone (iPhone : Apple, Android : Google, ordinateur : les deux).
- Apple : `.pkpass` signé (CMS détachée SHA-256, certificat de pass + WWDR), web service PassKit complet (inscription, désinscription, liste des pass modifiés, pass à jour avec 304, journaux) et notifications APNs après chaque tampon ou cadeau.
- Google : classe par établissement, objet loyalty par carte, lien d'ajout signé (JWT), mise à jour de l'objet après chaque tampon ou cadeau.
- Base : tables `wallet_passes` et `wallet_apple_registrations` fermées aux clients. Le QR du pass est un identifiant dédié (« C8W: »), haché, accepté au comptoir du seul bon commerce et annulé lors d'une récupération de carte. Les changements de solde, de cadeau, de couleurs ou de programme marquent les pass à mettre à jour ; les échecs sont consignés et retentés (après chaque action et par une tâche Vercel quotidienne). La tâche surveille aussi l'expiration du certificat Apple.
- Visuels du pass : logo écureuil fourni par Kader (icône et logo Apple, logo Google). Le fond reprend la couleur du commerce.

### Preuves
- `tests/unit/wallet.test.ts` (9 tests) : pkpass décompressé, manifeste SHA-1 vérifié, signature vérifiée par `openssl cms -verify` avec une autorité de test, JWT Google vérifié avec la clé publique, insertion ou mise à jour Google (409 → PATCH) avec une réponse simulée.
- `tests/db/wallet.test.ts` (7 tests) : accès refusé aux visiteurs et aux comptes connectés, un seul pass par carte et par plateforme, QR limité au bon commerce, marquage après tampon, reprise sans perte d'un changement concurrent, inscriptions Apple, annulation après récupération.
- Parcours complet contre `next start` en local, avec des certificats de test : téléchargement du pass (200, `application/vnd.apple.pkpass`), inscription refusée sans jeton (401) puis acceptée (201/200), liste (200/204), tampon avec le QR du pass, nouvelle version du pass (1/3), 304, mauvais jeton refusé (401), tâche planifiée refusée sans secret (401). L'APNs est injoignable depuis l'environnement de test : l'erreur est bien notée en base.
- Suite complète : 57 tests verts, typage, lint et build OK.

### Limites
- **Aucun test sur un vrai iPhone ni chez Google** : il faut les comptes (voir docs/WALLET.md). Les notifications Apple ne fonctionnent qu'en production.
- Les boutons sont en texte ; il faut mettre les badges officiels Apple et Google avant l'ouverture au public.
- Google : tant que l'accès de publication n'est pas accordé, seuls les comptes testeurs peuvent ajouter la carte.
- (Corrigé le 16/12) Un changement d'apparence met aussi à jour la classe Google.

### Prochaine action (Kader)
- Google (gratuit) : créer l'émetteur et le compte de service, puis saisir les variables dans Vercel (docs/WALLET.md).
- Apple (99 $/an, à valider) : compte Developer, Pass Type ID, certificat, variables Vercel.
- Appliquer la migration `20261213160000_wallet.sql` en production.

## Tranche 5 : messages du commerçant vers ses clients (15/12/2026)

### Ce qui fonctionne (en local)
- Nouvelle section **« Messages à vos clients »** dans l'espace gérant (`/manager/[id]`, ancre `#messages`, gérant seulement). Trois sortes de messages, tous envoyés **par le Wallet** (pas de web push, pas de SMS) :
  - **Message maintenant** (promo, nouveauté, horaire) : texte libre de 140 caractères, aperçu de la notification, confirmation avant envoi. Part vers toutes les cartes ajoutées à Apple Wallet ou Google Wallet.
  - **Rappel du cadeau à récupérer** : automatique, X jours après le cadeau gagné s'il n'est pas utilisé (7 jours par défaut, 2 à 60). Un seul rappel par cadeau. **Activé par défaut.**
  - **Relance des clients absents** : automatique après X jours sans passage (30 par défaut, 14 à 180). Une seule relance par absence. **Désactivée par défaut**, le gérant l'active.
  - Textes modifiables, avec `{cadeau}` et `{reste}` (tampons manquants).
- Côté client : notification sur l'écran verrouillé, et le message reste visible sur la carte (Apple : au dos, « Message de … » ; Google : bloc message, 14 jours).
- Technique : Apple notifie quand un champ du pass change (`changeMessage`), donc le champ message est toujours présent et un texte identique au précédent reçoit la date. Google : `addMessage` en `TEXT_AND_NOTIFY`, puis sans notification si Google refuse (quota).
- **Anti-spam, appliqué en base** : promos limitées à 1 par 24 h et 3 par 7 jours, même texte refusé pendant 30 jours ; aucun message automatique à un client qui en a reçu un depuis moins de 3 jours ; Google limite de toute façon à 3 notifications par carte et par 24 h. Rien n'est envoyé aux cartes sans Wallet, ni aux pass ajoutés après la promo, ni pour un commerce en fin d'essai.
- Tâche planifiée Vercel déplacée de 6 h à **10 h** (9 h UTC) pour ne pas réveiller les clients ; elle crée les messages automatiques puis envoie tout ce qui est en attente, par lots, jusqu'à 45 s.

### Preuves
- `tests/db/wallet-messages.test.ts` (6 tests) : accès refusé aux visiteurs et aux autres commerces, promo envoyée aux seules cartes avec Wallet (un client sur deux Wallets compté une fois), quotas jour/semaine, doublon refusé, réglages et bornes, rappel cadeau unique, relance unique par absence puis nouvelle relance datée, rien en fin d'essai, message Google transmis une seule fois.
- `tests/unit/wallet.test.ts` (+3) : champ message Apple avec `changeMessage`, message Google (identifiant, 14 jours), repli sans notification sur quota dépassé.
- Suite complète : 85 tests verts, typage, lint et build OK. Écran vérifié sur iPhone 13 (émulation) sans débordement ; envoi réel de bout en bout contre `next start` (l'appel à Google échoue faute de vrais identifiants et l'erreur est bien notée en base).

### Limites
- **Rien ne part tant que les Wallets ne sont pas activés** (Apple en attente, Google à créer). L'écran l'indique au gérant et le bouton reste grisé.
- Non testé sur un vrai iPhone ni chez Google : à vérifier dès l'activation (texte de la notification, délai).
- Les clients qui n'ajoutent pas la carte au Wallet ne reçoivent rien.

### Prochaine action
- Appliquer la migration `20261215080000_wallet_messages.sql` en production (avec ou après celle du Wallet).

## Tranche 6 : « Personnaliser ma carte » (16/12/2026)

### Ce qui fonctionne (en local)
- Nouvelle page **`/manager/[id]/carte`** (bouton « Personnaliser ma carte » dans l'espace gérant ; lien « Modifier la carte » dans /admin pour chaque commerce). Ouverte au gérant et à l'administrateur Cumul8 (MFA) ; refusée aux employés et aux autres comptes.
- Le gérant règle : **logo** (PNG, redimensionné dans le navigateur à 512 px), **photo du bandeau** (recadrée en 1125 × 432), nom affiché et option « nom à côté du logo », **8 ambiances** prêtes (Espresso, Nuit, Bleu roi, Noir & or, Bordeaux, Sapin, Crème, Rose), couleurs du fond, du texte et des tampons (automatique possible), **14 dessins de tampons**, achat, cadeau, conditions.
- **Aperçu en direct** : iPhone (Cartes), Android (Google Wallet), carte web, avec un curseur de tampons. Mise en page mobile : aperçu en haut, bouton « Enregistrer » collé en bas.
- **Cartes Wallet aux couleurs du commerce** : Apple reçoit le logo, l'icône (logo sur la couleur de la carte) et un **bandeau de tampons dessiné** (ronds avec le pictogramme, cadeau au dernier, photo en fond si fournie). Google reçoit le logo rond et le même bandeau (`heroImage`). Plus de champ principal Apple (il cachait le bandeau).
- Chaque changement marque les cartes Wallet du commerce à mettre à jour (Apple : notification silencieuse puis nouveau pass ; Google : classe puis objet).
- **Cadeau modifiable à tout moment** (les cadeaux déjà gagnés gardent leur libellé). Le nombre de tampons reste bloqué dès le premier tampon.
- Images publiques : `/api/carte/[id]/image/{logo|banniere}`, `/api/carte/[id]/logo-rond`, `/api/carte/[id]/tampons?n=&t=` (aucune donnée de carte, rien pour un brouillon).

### Preuves
- `tests/db/card-design.test.ts` (5), `tests/unit/carte.test.ts` (4), `tests/e2e/carte-design.spec.ts` (2, iPhone 13 émulé, sans débordement). Suite complète : 98 tests unitaires et base + 8 parcours navigateur verts, typage, lint, build OK.

### Prochaine action
- Appliquer la migration `20261216120000_card_design.sql` en production (éditeur SQL Supabase, puis inscrire la version). Sans elle, le site marche comme avant mais la page « Personnaliser ma carte » répond 404.
- Vérifier sur un vrai iPhone : logo, bandeau de tampons, mise à jour après changement de couleur.

## Tranche 9 : accroche B, pages métier, pages compte premium (18/12/2026, PR, non fusionnée)

- Test A/B « accroche-1 » sur la 1re section de l'accueil : A = accroche actuelle, B = « Vos clients sont déjà venus. Donnez-leur une raison de revenir. » (CTA « Voir ma carte gratuitement » + « Essayer pendant 30 jours »). Tirage 50/50 avant affichage, gardé pour l'onglet (stockage de session, aucun cookie), forçable avec `?v=a` ou `?v=b`. Compteurs anonymes par version (table `private.site_variant_counts`), tableau et verdict statistique (test z, 100 visites mini par version) dans /admin. Migration `20261218200000_ab_test.sql` à appliquer en prod avec l'accord de Kader.
- Formulaire « aperçu offert » raccourci : nom du commerce, Instagram ou site, email ou téléphone pro, autorisation logo ; prénom, activité, ville en facultatif.
- Prototypes /coffee-shop et /barbier (non indexés, hors sitemap) : accroche, démo animée à la carte du métier, idées de récompenses, simulateur présélectionné, FAQ, demande d'aperçu.
- Pages inscription, connexion, mot de passe oublié et changement de mot de passe refaites (fond de marque, carte centrée, étape, encart offre, œil sur le mot de passe).
- Même niveau visuel partout : espaces gérant, Sales et Admin avec bandeau de marque et onglets (Vue d'ensemble, Ma carte, Affiche A5, Scanner), liste d'établissements et formulaire de création refaits, champs et tableaux harmonisés ; invitation d'équipe, récupération de carte et pages légales refaites.

## Tranche 8 : landing orientée acquisition et simulateur honnête (18/12/2026, branche claude/project-thread-f6kv4q)

### Ce qui change
- Premier écran : texte à gauche, téléphone à droite qui joue en boucle le parcours client (scan du QR, carte ouverte, tampon validé, cadeau, relance Wallet). Respecte « réduire les animations ». Boutons « Créer ma carte » et « Demander une démo » dès le haut.
- Section « Récompenses, rappels et relances » remontée juste après le premier écran.
- 3 vidéos (versions sans voix, 540 × 960, ~0,7 Mo chacune, chargées au clic seulement) + liens Instagram et TikTok @getcumul8 (section vidéos et pied de page).
- Formulaire « Recevoir un aperçu gratuit » à côté de la demande de démo, sans migration : même table `demo_requests`, activité préfixée « Aperçu · », détails (ville, Instagram/site, accord logo) dans `message` (pas encore affiché dans Admin).
- Toulouse : « Équipe basée à Toulouse, partout en France » (premier écran, FAQ, rendez-vous). Remplace la règle du 13/12 « jamais Toulouse », sur demande de Kader du 16/12.
- Formulations : « Aucune donnée personnelle » → « Aucun nom ni téléphone requis pour créer sa carte » (landing, carte client, dos du pass Wallet) ; « Zéro triche » → « Validation sécurisée par votre équipe » ; comparatif et textes métier adoucis.
- Cohérence : les limites de messages réelles (1 promo/jour et 3/semaine par établissement, un rappel par cadeau, une relance par absence, relance désactivée par défaut) sont écrites pareil sur la landing et dans les CGV ; la politique de confidentialité ajoute les données Wallet et les prestataires Apple et Google.
- Simulateur (`src/lib/simulation.ts`) : taux d'adoption modifiable (30 % par défaut, hypothèse affichée), trois scénarios côte à côte 0/3/5 %, chiffre d'affaires affiché pour information seulement, résultat net en marge (marge − cadeaux − abonnement), pertes en rouge, point d'équilibre en % de passages. Valeurs métier présentées comme exemples, plus comme moyennes. Erreur corrigée : le barbier « de 3 à 5 semaines = 5 passages perdus » (faux) devient « de 3 à 4 semaines = 4 passages ».

### Preuves
- Unitaires 49/49, navigateur 12/12 (dont nouveau `tests/e2e/emails.spec.ts` : mot de passe oublié via Mailpit local), captures mobiles sans débordement, typage, lint, build OK.
- Aucun débordement horizontal de 320 à 1440 px. Mobile 4G simulée : LCP ~1,2 s, 363 Ko au chargement.
- Captures : /mnt/project-files/cumul8/captures/landing-v4/.

### Limites
- getcumul8.com et les profils Instagram/TikTok ne sont pas joignables depuis l'environnement de travail : liens vérifiés dans le code, pas en ligne.
- Emails testés sur Supabase local (Mailpit) ; les modèles Resend de production ne sont pas retestés (déjà testés le 14/12).
## Tranche 7 : mesure des sources d'acquisition (18/12/2026, en ligne)
- Comptage **anonyme sans cookie** (compteurs quotidiens étape × canal en base, aucun identifiant) : visite, démo, simulateur, début d'inscription, demande de démo.
- Question facultative à l'inscription « Comment avez-vous connu Cumul8 ? », pré-remplie par le lien suivi, avec code commercial ou partenaire.
- **/admin → Sources d'acquisition** : entonnoir par canal jusqu'au 1er cadeau et à l'abonnement payant. Aucune donnée historique : départ à zéro.
- Liens UTM + QR codes par canal : `/mnt/project-files/cumul8/tracking/`, script `scripts/liens-suivis.mjs`. Guide : `docs/MESURE-ACQUISITION.md`. Politique de confidentialité mise à jour.
- Migration `20261216170000_acquisition.sql` appliquée en prod le 18/12 (éditeur SQL, inscrite dans schema_migrations), PR fusionnée avec accord de Kader.

## Verdicts au 13/12/2026
- **Démo commerciale** : prête en local ; prête en ligne dès le déploiement.
- **Pilote réel** : **bloqué** tant que ne sont pas faits : test de restauration de sauvegarde, test sur iPhone et Android réels (SMTP vérifié le 14/12). Isolation des commerces, authentification et intégrité des tampons sont vérifiées par les tests.
- **Paiements** : **non prêts** pour un encaissement réel (compte Stripe, statut de TVA, CGV et validation juridique de la vente hors établissement requis). Aucun débit possible en l'état.

## Dépenses engagées
Aucune par Claude. Domaine getcumul8.com acheté par Kader.
