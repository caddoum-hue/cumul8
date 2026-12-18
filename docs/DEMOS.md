# Démonstrations commerciales (Cumul8 Sales)

Créer en deux minutes une carte de fidélité aux couleurs d'un prospect, et lui envoyer un lien privé.

## Pour le commercial

1. Cumul8 Sales → **Démos** (`/sales/demos`) → **Nouvelle démo**.
2. Choisir le métier : couleurs, tampons, cadeau et conditions se remplissent seuls (11 modèles :
   fast-food/snack, pizzeria, barbershop, coffee shop, boulangerie, onglerie/institut, lavage auto,
   bubble tea/glacier, coiffeur, restaurant, autre).
3. Taper le nom du commerce et la ville. Ajuster si besoin. Rattacher le prospect (facultatif).
4. Logo : **uniquement** s'il a été fourni par le commerce ou s'il a autorisé son usage (case obligatoire).
   Sinon, laisser vide : la carte affiche le nom.
5. **Créer** → la démo apparaît dans la liste avec :
   - **Copier le lien** : à envoyer au commerçant (`/demo/<jeton>`).
   - **Ouvrir** : la montrer sur son téléphone en rendez-vous (ces ouvertures ne sont pas comptées).
   - **Partager (Instagram…)** : partage natif du téléphone avec l'image jointe (Instagram, Messenger…).
   - **WhatsApp** / **Email** : message prérempli (vouvoiement, présenté comme un aperçu) avec le lien.
   - **Image 1080×1350** (publication, DM, email) et **Story 1080×1920** (story Instagram, statut WhatsApp).
   - **Affiche A5** : exemple imprimable, marqué « EXEMPLE », dont le QR ouvre la démo.
   - **Prolonger 90 jours**, **Modifier**, **Révoquer** (définitif).
6. La liste indique combien de fois le prospect a ouvert le lien, et quand.

## Ce que voit le prospect

Une page sans compte : sa carte dans un iPhone ou un Android, l'écran de l'équipe qui scanne et valide
les tampons, la notification « plus que N tampons », le cadeau débloqué, puis **Démarrer mon essai gratuit**
(`/inscription?depuis=demo`). C'est lui qui crée son compte : aucune démo ne crée de compte commerçant.

## Garde-fous

- Mention « DÉMO FICTIVE » en haut de chaque page, sur le visuel PNG et sur l'affiche.
- Séparé de la production : table `sales_demos` seule, aucune ligne dans `establishments`, `cards`,
  `loyalty_events`. Les tampons sont simulés dans le navigateur, rien n'est enregistré.
- Non indexé : `noindex` (balise et en-tête `X-Robots-Tag`), `/demo/` interdit dans `robots.txt`, jeton aléatoire de 24 caractères.
- Révocable à tout moment, expiration automatique à 90 jours.
- Chaque démo appartient au commercial qui l'a créée ; un autre commercial ne la voit pas.
  L'administrateur voit et peut révoquer toutes les démos. Un commercial dont le rôle est retiré n'y a plus accès.

## Mise en production

Migration `supabase/migrations/20261216150000_sales_demos.sql` à appliquer avec l'accord de Kader
(n'altère aucune table existante).
