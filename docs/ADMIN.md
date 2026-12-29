# Accès Admin et Sales

## Désigner l'administrateur (une seule fois, par Kader)

Aucun rôle privilégié n'est attribuable depuis l'application. Le premier administrateur est désigné à la main :

1. Créer son compte normalement sur `/inscription` et confirmer l'email.
2. Supabase → *SQL Editor* → exécuter, en remplaçant l'adresse :
   ```sql
   update public.profiles set is_platform_admin = true
   where id = (select id from auth.users where email = 'votre-adresse@exemple.fr');
   ```
3. Se connecter, ouvrir `/admin` : la vérification en deux étapes (application d'authentification) est exigée avant tout accès.
   Sans MFA validée, le drapeau ne donne accès à rien (vérifié en base : session `aal2` obligatoire).

## Commerciaux

- Le commercial crée son compte sur `/inscription`, puis l'admin lui donne le rôle depuis `/controle/commerciaux`.
- Il accède à `/sales` : uniquement ses prospects, jamais les clients finaux des commerces.
- « Payant vérifié » ne peut être posé que par Admin. Au passage en « Pilote », l'attribution est verrouillée ; un changement (litige) passe par Admin avec motif et historique.
- Demandes de démo du site : visibles par Admin seulement, puis attribuées à un commercial (création du prospect).
- Commissions : barème non activé tant que le contrat n'est pas validé.

## Désactiver un commerce

`/admin` → Commerces → Désactiver (motif obligatoire, journalisé). Aucune donnée n'est effacée ; la réactivation est possible.

## Centre de contrôle

`/controle` (administrateur, vérification en deux étapes) réunit les grands menus : Prospection, Suivi des prospects, Commerciaux, Acquisition, Admin.
« À traiter » n'affiche que ce qui attend vraiment : impayés, demandes du site, réponses, intéressés, essais finis dans 7 jours, relances, commerces prêts à contacter.
Les chiffres de Prospection portent sur les fiches attribuées à l'administrateur ; ceux de Commerciaux et Suivi, sur toute l'équipe. Un tiret signifie « lecture impossible », jamais zéro.
