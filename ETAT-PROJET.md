# État du projet Cumul8

Dernière mise à jour : 12/12/2026, fin de la tranche 1 (développement local).
Destiné à Kader et à la revue produit. Aucun secret ni donnée personnelle dans ce fichier.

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

Couvert par les tests navigateur : inscription avec lien reçu par email, création et activation, affiche, carte sur iPhone émulé, cookie httpOnly, tampon par code manuel avec mise à jour en direct chez le client, coupure réseau puis nouvelle tentative (3 tampons enregistrés au total, pas 4), cadeau débloqué puis remis, récupération sur un autre téléphone émulé et révocation de l'ancien. Scanner caméra avec caméra simulée : carte affichée 0,25 s après ouverture du scanner ; QR de l'affiche refusé.

Captures (émulation, pas de vrai téléphone) : `/mnt/project-files/cumul8/captures/`.

### Limites connues
- **Rien n'est testé sur un vrai iPhone ou Android** : uniquement émulation Chrome. À faire avant le pilote, en HTTPS.
- Pas encore hébergé : aucune préproduction HTTPS.
- Pas d'envoi d'email en dehors du serveur de test local (SMTP réel à configurer). Les invitations se transmettent par lien.
- Récupération par email vérifié : non livrée (le code de récupération et le lien privé sont disponibles).
- Tableau de bord Manager limité à trois compteurs ; indicateurs de deuxième visite à faire (tranche 2).
- Pas encore : landing complète, démo interactive, calculateur, Sales, Admin, Stripe, Wallets, export CSV, logo du commerce, documents juridiques, procédure de sauvegarde et restauration.
- Pas de MFA admin (pas d'espace Admin pour l'instant ; `is_platform_admin` n'est modifiable qu'en base).

### Bloquants pour le pilote du 14/12
1. Hébergement HTTPS (Vercel Pro 20 $/mois par développeur, ou équivalent) et projet Supabase en région UE : comptes à créer par Kader.
2. Sauvegardes : Supabase Pro (25 $/mois, sauvegardes quotidiennes) ou sauvegarde scriptée à mettre en place et à tester (restauration).
3. Test du parcours sur iPhone Safari et Android Chrome réels.
4. Domaine et SMTP vérifié avant tout email envoyé à un commerçant réel.

## Prochaine tranche (2)
Landing et démo, calculateur (avec le test obligatoire), Manager (tableau de bord avec taux de deuxième visite à 30 jours, export CSV protégé), mode pilote, préproduction si autorisée.

## Dépenses engagées
Aucune.
