# Cumul8 Sales : CRM de prospection

Accès : rôle commercial (donné par Admin) ou Admin avec MFA. Chaque commercial ne voit que ses dossiers ; Admin peut afficher toute l'équipe.

| Écran | Usage |
|---|---|
| `/sales` Pipeline | 14 colonnes de statut, filtres (recherche, métier, quartier, ville, tournée, statut, potentiel, canal, commercial pour Admin), export CSV filtré |
| `/sales/prospect/<id>` Fiche | toutes les informations, boutons Appeler / Itinéraire / Instagram / Site / Démo, journal des échanges, relances, historique immuable |
| `/sales/relances` | relances en retard, du jour, à venir, et « prochaines actions » échues |
| `/sales/terrain` | vue téléphone : une tournée ou un quartier triés par adresse, gros boutons, « Noter le passage » en 2 gestes |
| `/sales/import` | import CSV en deux temps (vérifier puis importer), voir `docs/CRM-IMPORT.md` |
| `/sales/tableau-de-bord` | chiffres réels : taux de réponse, de démonstration, d'activation et de conversion payante, MRR réel, entonnoir par canal, par métier, par variante de message et par commercial (Admin), motifs de refus, relances, commissions. Les prospects marqués « Test » sont exclus (case « Inclure les tests ») |
| `/sales/demos` | générateur de démonstrations (fil séparé) |
| `/sales/prospection` | prospection enrichie, session rapide et messages, voir `docs/PROSPECTION.md` |

## Règles

- Statut « Abonnement payant » : posé uniquement par Admin après vérification de l'encaissement.
- L'attribution se verrouille au passage en « Essai activé » ; seul Admin réattribue (motif obligatoire, historisé).
- **Opposition à la prospection** : statut forcé « Ne plus contacter », téléphone, email, Instagram et interlocuteur effacés, relances ouvertes supprimées, plus aucune interaction sortante possible. Seul Admin peut la lever. Des clés de dédoublonnage (nom normalisé + code postal, téléphone, email, domaine, Instagram) sont conservées dans un schéma privé, jamais lisible par les commerciaux, uniquement pour ne pas réimporter ce commerce.
- Doublons : refusés à la création manuelle et à l'import, tous commerciaux confondus, sans révéler le dossier d'un collègue.
- Entonnoir : chaque prospect garde l'étape la plus avancée atteinte (`furthest_rank`), même s'il est perdu ensuite.

## Étapes et pilotage (migration 20261218190000)

Étapes : À qualifier, À contacter, Contacté, Réponse reçue, Intéressé, Maquette demandée, Maquette envoyée, Démonstration réalisée, Essai commencé, Premier véritable tampon, Commerce actif à J+7, Client payant, Perdu, Ne plus contacter. L'ancien statut « Rendez-vous » devient « Démonstration réalisée » (clé `demo_realisee`, l'ancienne clé `rendez_vous` reste acceptée à l'import).

- **Étapes mesurées** : Admin lie un prospect à son compte commerçant (fiche, « Compte commerçant lié »). Ensuite les 4 dernières étapes avancent seules d'après la base, jamais en arrière, et l'historique les marque « mesuré » : Essai commencé = début d'essai ; Premier véritable tampon = premier tampon non annulé ; Commerce actif à J+7 = un tampon au moins 7 jours après le début de l'essai ; Client payant = abonnement Stripe actif. Les commerces de démonstration sont ignorés.
- **MRR réel** : somme des abonnements actifs des commerces liés (19,90 € mensuel, 199 €/12 annuel). Admin voit aussi le MRR de toute la plateforme.
- **Taux** (sur les prospects contactés) : réponse = Réponse reçue ou plus ; démonstration = Démonstration réalisée ou plus ; activation = Commerce actif à J+7 ; conversion payante = Client payant. Calculés sur l'étape la plus avancée atteinte.
- **Variante de message** : texte libre (ex. `DM-A`). Notée sur la fiche ou sur un échange sortant ; la première variante envoyée est retenue pour le prospect.
- **Motif de refus** : liste fixe (prix, déjà équipé, carte papier suffit, pas le temps, caisse, clients ne l'utiliseront pas, voir avec l'associé, pas intéressé, fermé/injoignable, autre), gardé seulement si le statut est Perdu.
- **Tests** : case « Prospect de test » ; exclus des chiffres et des commissions par défaut.

## Commissions

Aucune règle n'est livrée : le barème dépend du contrat commercial, pas encore validé. Admin saisit une règle (montant fixe, ou pourcentage d'une base mensuelle HT × nombre de mois, éventuellement limitée à un canal et à une période), puis la **valide** : elle devient visible des commerciaux et ne se modifie plus (on l'archive et on en crée une autre). Le déclencheur est unique : passage en « Client payant ». Aucune commission sur une démo ou un essai gratuit. Le montant affiché est une estimation ; le versement suit le contrat.

## Migration

`supabase/migrations/20261216140000_crm.sql`. Elle convertit les anciens statuts (`demo` → `demo_envoyee`, `pilote` → `essai_active`, `payant_verifie` → `abonnement_payant`) et remplace `sales_upsert_prospect` par `sales_save_prospect`. À appliquer en production seulement avec l'accord de Kader, avant de déployer le code.

`supabase/migrations/20261218190000_crm_pilotage.sql` (mission 6) : ajoute les étapes Intéressé et Démonstration réalisée (convertit `rendez_vous`), les colonnes variante, motif de refus, test, compte lié, la synchronisation des étapes mesurées et le nouveau tableau de bord. Même règle : accord de Kader avant la production.
