# Cartes Apple Wallet et Google Wallet

Le client ajoute sa carte de fidélité à son téléphone en un geste, depuis sa carte web. Ensuite, à chaque tampon ou cadeau validé au comptoir, la carte du Wallet se met à jour toute seule. La carte web continue de fonctionner sans Wallet.

Chaque Wallet s'active **séparément**. Tant qu'il manque une valeur, son bouton reste masqué : aucun bouton inactif, aucun faux « ajouté ».

## Comment ça marche

| Étape | Apple Wallet | Google Wallet |
|---|---|---|
| Ajout | Bouton « Ajouter à Apple Wallet » sur la carte web (iPhone et ordinateur). Le serveur fabrique un fichier `.pkpass` signé avec le certificat Cumul8. | Bouton « Ajouter à Google Wallet » (Android et ordinateur). Le serveur crée la carte chez Google puis ouvre la page d'ajout de Google. |
| Au comptoir | Le vendeur scanne le QR du Wallet comme celui de la carte web. | Pareil. |
| Mise à jour | Après le tampon, Cumul8 envoie une notification Apple ; l'iPhone télécharge la nouvelle version (web service PassKit, `/api/wallet/apple`). | Après le tampon, Cumul8 modifie la carte chez Google (API REST). |
| Message du commerçant | Le champ « Message de … » au dos du pass change : l'iPhone affiche une notification avec le texte. | Message ajouté à la carte avec notification (`addMessage`, TEXT_AND_NOTIFY). |
| En cas d'échec | Erreur notée en base (`wallet_passes.last_sync_error`), nouvel essai au prochain tampon et chaque jour à 10 h (tâche planifiée Vercel). | Pareil. |
| Carte récupérée sur un autre téléphone | L'ancien pass est annulé, son QR ne marche plus. Le client peut en ajouter un nouveau. | La carte passe à l'état inactif. |

Sécurité : le QR du Wallet est un identifiant dédié, haché en base et révocable. Il ne contient aucune donnée personnelle et ne donne jamais de tampon seul. Seuls les comptes de l'établissement peuvent l'utiliser au comptoir. Les fonctions Wallet ne sont accessibles qu'au serveur, avec la clé service.

## Apparence de la carte

Le gérant (ou un administrateur Cumul8) règle l'apparence dans **Espace gérant → Personnaliser ma carte** : logo, photo du bandeau, couleurs, dessin des tampons, nom, cadeau. Les pass déjà installés sont mis à jour automatiquement.
- Apple : `logo.png` (logo du commerce, 480 × 150 max), `icon.png` (logo sur la couleur de la carte), `strip.png` (bandeau des tampons dessiné par `src/lib/carte/visuels.tsx` avec `next/og`, photo en fond si fournie). Sans logo, ce sont les images Cumul8.
- Google : `programLogo` = `/api/carte/[id]/logo-rond`, `heroImage` = `/api/carte/[id]/tampons?n=…&t=…&v=…` (l'adresse change à chaque tampon). La classe Google est remise à jour après un changement d'apparence.
- Migration : `supabase/migrations/20261216120000_card_design.sql`.

## Messages aux clients

Le gérant écrit ses messages dans l'espace gérant, section « Messages à vos clients » :
- **message maintenant** (promo, nouveauté), envoyé à toutes les cartes ajoutées à un Wallet ;
- **rappel du cadeau à récupérer**, automatique après X jours (activé par défaut) ;
- **relance des clients absents**, automatique après X jours sans passage (à activer).

Les messages automatiques sont créés chaque jour vers 10 h par la tâche planifiée. Limites : 1 promo par jour et 3 par semaine, pas deux fois le même texte en 30 jours, au plus un message automatique tous les 3 jours par client. Google limite en plus à 3 notifications par carte et par 24 h : au-delà, le message s'affiche sur la carte sans notification. Migration : `supabase/migrations/20261215080000_wallet_messages.sql`.

## Variables à saisir dans Vercel

Allez dans Vercel → projet cumul8 → Settings → Environment Variables → environnement **Production**. Cochez « Sensitive » pour chaque valeur. Après l'ajout, faites **Redeploy**. Ne collez jamais ces valeurs dans un chat ni dans le dépôt.

| Variable | Quoi |
|---|---|
| `WALLET_SECRET` | 64 caractères aléatoires : `openssl rand -base64 48`. **Ne plus jamais la changer** une fois des cartes ajoutées, sinon leurs QR ne marchent plus. |
| `SUPABASE_SERVICE_ROLE_KEY` | Déjà prévue pour Stripe. Supabase → Project Settings → API Keys → `service_role`. |
| `CRON_SECRET` | 32 caractères aléatoires. Vercel s'en sert pour appeler la tâche quotidienne de reprise. |

### Google Wallet (gratuit)

1. Ouvrez https://pay.google.com/business/console avec le compte Google de Cumul8. Créez le profil émetteur (« Google Wallet API »). Notez l'**Issuer ID** : c'est un nombre d'environ 19 chiffres.
2. Ouvrez https://console.cloud.google.com, créez un projet « cumul8-wallet », puis activez l'API **Google Wallet API** (APIs & Services → Library).
3. Allez dans IAM & Admin → Service Accounts → Create. Donnez-lui le nom `cumul8-wallet`, sans rôle. Ensuite : Keys → Add key → JSON. Le fichier téléchargé est **secret**.
4. Retournez dans la Google Pay & Wallet Console, menu **Users** → Invite a user. Entrez l'adresse du compte de service (`…@….iam.gserviceaccount.com`) avec l'accès **Developer**.
5. Dans Vercel, ajoutez :
   - `WALLET_GOOGLE_ENABLED` = `true`
   - `GOOGLE_WALLET_ISSUER_ID` = l'Issuer ID
   - `GOOGLE_WALLET_SERVICE_ACCOUNT_JSON` = le contenu complet du fichier JSON, collé tel quel
6. Redeploy, puis testez sur un téléphone Android.
7. **Mode démo Google** : tant que l'accès de publication n'est pas accordé, seuls les comptes Google ajoutés comme testeurs peuvent enregistrer la carte. Ajoutez-les dans la console (Users ou Test accounts). Pour ouvrir l'ajout à tous, demandez **Request publishing access** dans la console. Google demande des infos sur l'entreprise et des captures du parcours, et valide en quelques jours.

### Apple Wallet (compte Apple Developer, 99 $ par an)

Prix vérifié sur https://developer.apple.com/programs/ le jour de l'achat. En **individuel**, l'inscription est rapide. En **organisation**, il faut un numéro D-U-N-S, ce qui prend plusieurs jours.

1. Inscrivez-vous sur https://developer.apple.com/programs/enroll/. Une fois accepté, notez le **Team ID** (10 caractères) dans Account → Membership details.
2. Allez dans Certificates, Identifiers & Profiles → Identifiers → **+** → **Pass Type IDs**. Description « Cumul8 carte », identifiant `pass.com.getcumul8.carte`.
3. Créez la demande de certificat. Pas besoin de Mac, dans un terminal :
   ```sh
   openssl req -new -newkey rsa:2048 -nodes -keyout pass.key -out pass.csr -subj "/CN=Cumul8 Pass/C=FR"
   ```
   `pass.key` est **la clé secrète** : gardez-la hors du dépôt.
4. Sur la page du Pass Type ID, cliquez sur **Create Certificate**, envoyez `pass.csr`, puis téléchargez `pass.cer`. Convertissez-le :
   ```sh
   openssl x509 -inform DER -in pass.cer -out pass.pem
   curl -sO https://www.apple.com/certificateauthority/AppleWWDRCAG4.cer
   openssl x509 -inform DER -in AppleWWDRCAG4.cer -out wwdr.pem
   ```
5. Dans Vercel, ajoutez :
   - `WALLET_APPLE_ENABLED` = `true`
   - `APPLE_TEAM_ID` = le Team ID
   - `APPLE_PASS_TYPE_ID` = `pass.com.getcumul8.carte`
   - `APPLE_PASS_CERT_PEM` = contenu de `pass.pem`
   - `APPLE_PASS_KEY_PEM` = contenu de `pass.key`
   - `APPLE_WWDR_CERT_PEM` = contenu de `wwdr.pem`
   - `APPLE_PASS_KEY_PASSPHRASE` seulement si la clé a un mot de passe (pas avec la commande ci-dessus)
6. Redeploy, puis testez sur un iPhone : ajoutez la carte, mettez un tampon, et vérifiez que la carte du Wallet passe à 1 en quelques secondes.
7. **Le certificat expire au bout d'un an environ.** La tâche quotidienne affiche les jours restants (`appleCertDaysLeft`) et prévient dans les journaux Vercel 30 jours avant. Pour le renouveler, refaites les étapes 3 à 5 avec le même Pass Type ID. Les cartes déjà ajoutées continuent de fonctionner.

## Base de données (une fois)

Appliquez `supabase/migrations/20261213160000_wallet.sql` en production, de la même façon que les migrations précédentes (éditeur SQL Supabase). Inscrivez ensuite la version `20261213160000` dans `supabase_migrations.schema_migrations`.

## Ce qui est prouvé, et ce qui ne l'est pas encore

- Prouvé en local par les tests automatisés : le `.pkpass` est bien formé, le manifeste est correct et la signature CMS est vérifiée par `openssl`, avec une autorité de test. Le web service Apple fonctionne : inscription, liste des pass modifiés, pass à jour, 304, refus sans jeton. Le JWT Google est valide, la création et la mise à jour d'objet aussi, avec une réponse simulée. En base : un pass par carte, QR limité au bon commerce, mise à jour après tampon, reprise sur échec, annulation après récupération.
- **Pas encore prouvé** : l'acceptation par un vrai iPhone (il faut les certificats Apple), les notifications Apple (bloquées depuis l'environnement de test), et les appels réels à Google (il faut le compte de service). À valider sur de vrais téléphones dès que les comptes existent.
- Boutons : ce sont des boutons texte noirs. Avant l'ouverture au public, remplacez-les par les badges officiels en français d'Apple (« Ajouter à Cartes Apple ») et de Google (« Ajouter à Google Wallet »), comme le demandent leurs chartes.
