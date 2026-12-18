# Import CSV dans Cumul8 Sales

Page : **/sales/import** (rôle commercial ou admin). L'import se fait en deux temps :
1. **Vérifier** : le fichier est lu, chaque ligne est contrôlée, les doublons sont signalés. Rien n'est enregistré.
2. **Importer** : seules les lignes valides et non doublons sont créées, attribuées à la personne qui importe.

## Fichier

- UTF-8 (avec ou sans BOM), séparateur `,` ou `;` (détecté automatiquement), première ligne = en-tête.
- 1 000 lignes au maximum par fichier.
- Les colonnes inconnues sont ignorées ; l'ordre des colonnes n'a pas d'importance. Seule `nom_commerce` est obligatoire.
- Une donnée indisponible reste **vide**. Ne jamais inventer de coordonnées.
- Uniquement des coordonnées **professionnelles publiques** (pas de numéro ou d'email personnel).

Modèle : `/mnt/project-files/cumul8/prospection/MODELE-IMPORT-CRM.csv`.

| Colonne | Contenu | Règle |
|---|---|---|
| nom_commerce | Nom de l'établissement | obligatoire, 2 à 120 caractères |
| secteur | métier | `fast_food`, `pizzeria`, `barbershop`, `coffee_shop`, `boulangerie`, `onglerie_institut`, `lavage_auto`, `bubble_tea_glacier`, `autre` |
| ville | commune | 80 car. max |
| quartier | quartier ou secteur de la ville | 80 car. max (sert aux filtres et aux tournées) |
| adresse | adresse professionnelle | 200 car. max |
| code_postal | 5 chiffres | |
| latitude, longitude | coordonnées décimales (point) | facultatif, sert à l'itinéraire |
| site_internet | URL | `https://` ajouté si absent |
| instagram | compte professionnel | `@compte` ou URL, enregistré sans `@` |
| telephone_pro | téléphone professionnel public | chiffres, espaces, `+`, `.` |
| email_pro | email professionnel public | |
| source_nom | où l'information a été vérifiée | ex. « Site officiel », « Fiche Google » |
| source_url | lien vérifiable vers cette source | URL |
| date_verification | date de vérification | `AAAA-MM-JJ` |
| potentiel | `A`, `B` ou `C` | A priorité immédiate, B intéressant, C secondaire |
| justification_potentiel | critères observables | 300 car. max |
| tournee | nom de tournée terrain | ex. « T03 Capitole-Carmes » |
| canal_acquisition | canal | `instagram_organique`, `tiktok_organique`, `dm_instagram`, `cold_email`, `terrain`, `commercial_independant`, `partenaire`, `seo`, `site`, `recommandation`, `autre` (vide = `terrain`) |
| statut | étape du pipeline | voir ci-dessous (vide = `a_qualifier`) |
| commercial | ignoré à l'import | le prospect est attribué à la personne qui importe |
| derniere_interaction | date | `AAAA-MM-JJ` |
| prochaine_action | texte court | 200 car. max |
| objections | texte | 1 000 car. max |
| notes | texte | 2 000 car. max |
| lien_demo | lien de démonstration | URL https |
| opposition_prospection | `oui` / `non` | `oui` : statut forcé à `ne_plus_contacter`, téléphone, email et contact effacés |
| variante_message | facultatif | variante du message utilisée (ex. `DM-A`), 60 car. max |
| motif_refus | facultatif | clé de la liste ci-dessous, retenue seulement si statut `perdu` |
| test | facultatif, `oui` / `non` | `oui` : prospect de test, exclu des statistiques |
| contact | interlocuteur (facultatif, dernière colonne) | fonction ou prénom, 80 car. max ; jamais de coordonnées personnelles |

### Statuts (pipeline)

`a_qualifier` À qualifier · `a_contacter` À contacter · `contacte` Contacté · `reponse_recue` Réponse reçue · `interesse` Intéressé ·
`demo_demandee` Maquette demandée · `demo_envoyee` Maquette envoyée · `demo_realisee` Démonstration réalisée ·
`essai_active` Essai commencé · `premier_client` Premier véritable tampon · `actif` Commerce actif à J+7 ·
`abonnement_payant` Client payant (non importable) · `perdu` Perdu · `ne_plus_contacter` Ne plus contacter.

Anciennes clés acceptées : `rendez_vous` → `demo_realisee`, `maquette_demandee` → `demo_demandee`, `maquette_envoyee` → `demo_envoyee`.

### Motifs de refus (`motif_refus`)

`prix` · `deja_equipe` · `carte_papier` · `pas_le_temps` · `caisse` · `clients_nutiliseront_pas` · `associe` · `pas_interesse` · `ferme_injoignable` · `autre`.

## Doublons

Une ligne est un doublon si elle correspond à un prospect déjà en base (tous commerciaux confondus) ou à une ligne
précédente du même fichier sur l'un de ces critères :
- nom normalisé (minuscules, sans accents ni ponctuation) **et** même code postal (ou même ville si pas de code postal) ;
- même téléphone (chiffres seulement, `+33` ramené à `0`) ;
- même email ;
- même domaine de site internet (hors réseaux sociaux et plateformes de réservation) ;
- même compte Instagram.

Les doublons ne sont jamais importés. Si le prospect existant appartient à un autre commercial, l'écran l'indique sans
révéler ses informations. Un commerce en opposition (« ne plus contacter ») bloque toujours la ligne.
