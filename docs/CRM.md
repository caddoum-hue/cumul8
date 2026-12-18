# Cumul8 Sales : CRM de prospection

Accès : rôle commercial (donné par Admin) ou Admin avec MFA. Chaque commercial ne voit que ses dossiers ; Admin peut afficher toute l'équipe.

| Écran | Usage |
|---|---|
| `/sales` Pipeline | 13 colonnes de statut, filtres (recherche, métier, quartier, ville, tournée, statut, potentiel, canal, commercial pour Admin), export CSV filtré |
| `/sales/prospect/<id>` Fiche | toutes les informations, boutons Appeler / Itinéraire / Instagram / Site / Démo, journal des échanges, relances, historique immuable |
| `/sales/relances` | relances en retard, du jour, à venir, et « prochaines actions » échues |
| `/sales/terrain` | vue téléphone : une tournée ou un quartier triés par adresse, gros boutons, « Noter le passage » en 2 gestes |
| `/sales/import` | import CSV en deux temps (vérifier puis importer), voir `docs/CRM-IMPORT.md` |
| `/sales/tableau-de-bord` | chiffres réels : par statut, conversion par canal, par commercial (Admin), relances, commissions |
| `/sales/demos` | générateur de démonstrations (fil séparé) |

## Règles

- Statut « Abonnement payant » : posé uniquement par Admin après vérification de l'encaissement.
- L'attribution se verrouille au passage en « Essai activé » ; seul Admin réattribue (motif obligatoire, historisé).
- **Opposition à la prospection** : statut forcé « Ne plus contacter », téléphone, email, Instagram et interlocuteur effacés, relances ouvertes supprimées, plus aucune interaction sortante possible. Seul Admin peut la lever. Des clés de dédoublonnage (nom normalisé + code postal, téléphone, email, domaine, Instagram) sont conservées dans un schéma privé, jamais lisible par les commerciaux, uniquement pour ne pas réimporter ce commerce.
- Doublons : refusés à la création manuelle et à l'import, tous commerciaux confondus, sans révéler le dossier d'un collègue.
- Entonnoir : chaque prospect garde l'étape la plus avancée atteinte (`furthest_rank`), même s'il est perdu ensuite.

## Commissions

Aucune règle n'est livrée : le barème dépend du contrat commercial, pas encore validé. Admin saisit une règle (montant fixe, ou pourcentage d'une base mensuelle HT × nombre de mois, éventuellement limitée à un canal et à une période), puis la **valide** : elle devient visible des commerciaux et ne se modifie plus (on l'archive et on en crée une autre). Le déclencheur est unique : passage en « Abonnement payant ». Aucune commission sur une démo ou un essai gratuit. Le montant affiché est une estimation ; le versement suit le contrat.

## Migration

`supabase/migrations/20261216140000_crm.sql`. Elle convertit les anciens statuts (`demo` → `demo_envoyee`, `pilote` → `essai_active`, `payant_verifie` → `abonnement_payant`) et remplace `sales_upsert_prospect` par `sales_save_prospect`. À appliquer en production seulement avec l'accord de Kader, avant de déployer le code.
