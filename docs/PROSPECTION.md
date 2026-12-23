# Prospection (Cumul8 Sales)

Accès : `/sales/prospection`, réservé au rôle commercial et à Admin avec MFA (sinon 404, revérifié en base). Coût de fonctionnement : 0 €, aucune API payante, aucune clé.

| Écran | Usage |
|---|---|
| `/sales/prospection` | indicateurs cliquables, recherche instantanée, filtres, tableau, « Rechercher les nouveaux commerces » |
| `/sales/prospection/<id>` | coordonnées et preuves, score expliqué, messages, suivi, historique, modification |
| `/sales/prospection/session` | un commerce à la fois, compteur, barre d'avancement |
| `/sales/prospection/terrain` | regroupement, tournée Google Maps (parties de 10 arrêts), résultat de visite sur téléphone |
| `/sales/prospection/import` | fiches enrichies (JSON `cumul8-prospection-1`) et ancienne base ReplyPro (CSV) |

## Données

- Table `prospect_leads` : une ligne par prospect du CRM (`prospects`), mêmes droits de lecture, écriture uniquement par les fonctions `sales_lead_*` et `sales_leads_*`. Migration `20261223090000_prospection.sql`, purement additive.
- 13 statuts, reliés aux 14 étapes du CRM par `private.lead_stage` et `private.lead_status`. Un changement d'étape dans le Pipeline met le statut à jour.
- Une immatriculation ou une reprise n'est pas une ouverture : « Ouverture au public vérifiée » se coche avec une preuve et autorise seule les félicitations.
- Les vraies fiches ne sont pas dans le dépôt : elles sont importées depuis l'écran Importer.

## Règles

- Rien n'est envoyé automatiquement. Ouvrir un profil ne change aucun statut ; seul « J'ai envoyé ce message » note un contact.
- Contact à moins de 3 jours : refusé, sauf confirmation. Relances proposées à J+4 puis J+10, puis plus rien.
- « Ne plus contacter » : coordonnées et brouillons effacés, clés de dédoublonnage gardées (SIRET compris), réimport refusé. Seul Admin peut lever l'opposition.
- **Refus au registre** (`opposition_diffusion_commerciale`) : l'entreprise s'oppose à l'usage de ses données du registre pour la prospection. Le refus reste affiché dans le tableau, la fiche et le terrain. Depuis le 23/12/2026 (décision du propriétaire, migration `20261223150000_prospection_refus_registre.sql`), il ne bloque plus les DM et emails.
- Une fiche déjà connue n'est jamais écrasée à l'import : seuls ses champs vides sont complétés. Un ancien contact ou refus est repris si la fiche n'a jamais été sollicitée.

## Recherche de nouveaux commerces

BODACC (créations, ventes de fonds) puis API Recherche d'entreprises (Sirene et registre), sources publiques sous Licence Ouverte 2.0, environ 5 appels par seconde. Pistia n'est pas interrogé. Sont écartés : autres métiers, entreprises fermées ou non diffusibles, entrepreneurs individuels sans enseigne, adresses d'appartement. Instagram, email et Facebook ne sont pas publiés par ces registres : ils restent à chercher à la main (bouton « Chercher son Instagram »).

Ajouter une ville ou un métier : `src/lib/prospection/villes.ts`, passer `active: true`. Toulouse, Paris et la restauration sont activés aujourd'hui. Les villes actives donnent la note de proximité du score.

## Messages par métier

`src/lib/prospection/galeres.ts` : au moins trois galères par métier (heures creuses, plateformes, carte papier perdue…), en DM et en email. Un DM pose une seule question, sans lien ni promesse chiffrée. Le premier message proposé varie d'un commerce à l'autre. Une ouverture prouvée et récente garde le message de félicitations.

## Score sur 100

Fréquence d'achat 30, ouverture récente vérifiée 20, pertinence 20, Instagram 15, indépendant 10, proximité 5. Les deux notes par métier sont des estimations (`ACTIVITIES`). L'absence d'information sur un programme de fidélité ne compte pas.
