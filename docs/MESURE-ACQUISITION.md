# Mesure des sources d'acquisition

Objectif : savoir quel canal amène des visites, des inscriptions, des commerces actifs et des abonnements payants,
**sans cookie, sans bandeau, sans outil tiers et sans dépense**. Aucune donnée historique n'existe avant la mise en
service : les tableaux partent de zéro.

## Ce qui est mesuré

| Étape | Comment | Où |
|---|---|---|
| Visite du site | 1 par onglet, page d'accueil | Compteur anonyme |
| Démo utilisée | 1er clic dans la carte de démonstration | Compteur anonyme |
| Simulateur utilisé | 1er clic ou saisie dans le simulateur | Compteur anonyme |
| Début d'inscription | 1er clic dans le formulaire /inscription | Compteur anonyme |
| Demande de démo | Envoi du formulaire « rendez-vous » | Compteur anonyme |
| Compte créé, email confirmé, programme activé, 1re carte client, 1er tampon, 10 cartes, 1er cadeau débloqué, abonnement payant | Calculé à partir des vraies données du service | Profil du gérant |

Compteur anonyme = un total par jour, par étape et par canal (`private.site_daily_counts`). Ni IP, ni identifiant,
ni navigateur, ni page d'origine précise. Conservation 25 mois. Le navigateur garde seulement le canal d'arrivée
et les étapes déjà comptées dans le **stockage de session** (effacé à la fermeture de l'onglet).
C'est l'exemption « mesure d'audience » de la CNIL : pas de consentement à demander.

Côté comptes, le gérant répond (facultatif) à « Comment avez-vous connu Cumul8 ? » à l'inscription. La réponse est
pré-remplie quand il arrive par un lien suivi, et un champ « code du commercial ou du partenaire » apparaît pour ces
deux canaux. C'est ce qui sert pour les commissions. La politique de confidentialité le décrit.

Tableau de bord : **/admin → Sources d'acquisition** (7 j, 30 j, 90 j, 1 an). Les comptes sont une cohorte : gérants
inscrits sur la période et étapes qu'ils ont franchies à ce jour. Hors administrateurs, commerciaux, employés
invités et établissements de démo. « Payant » = au moins une facture Stripe encaissée (webhook signé).

## Canaux et liens

| Canal | Paramètres | Exemple |
|---|---|---|
| Instagram organique | `utm_source=instagram&utm_medium=organic` (ou `story`) | bio, stories |
| Message Instagram | `utm_source=instagram&utm_medium=dm` | prospection en DM |
| TikTok organique | `utm_source=tiktok` | bio |
| Email de prospection | `utm_source=email&utm_medium=cold-email&utm_campaign=<secteur>` | un lien par secteur |
| Prospection terrain | `utm_source=terrain&utm_medium=print&utm_campaign=<support>` | QR du flyer, de la carte de visite… |
| Commercial indépendant | `utm_source=commercial&utm_medium=referral&ref=<CODE>` | un lien par commercial |
| Partenaire apporteur | `utm_source=partenaire&utm_medium=referral&ref=<CODE>` | un lien par partenaire |
| Moteur de recherche | automatique (site d'origine Google, Bing, Qwant…) | — |

Sans paramètre, le site d'origine donne seulement une catégorie : moteur de recherche, Instagram, TikTok, autre site
ou accès direct. Les liens déjà publiés (`?utm_source=tiktok`, `?utm_source=instagram&utm_medium=organic&utm_campaign=bio`)
restent compris tels quels.

Générer les liens et QR codes (PNG 1200 px + SVG, bleu nuit) :

```bash
node scripts/liens-suivis.mjs ./sortie                      # tous les liens de base + LIENS-SUIVIS.csv
node scripts/liens-suivis.mjs ./sortie commercial JEAN-01   # lien + QR d'un commercial
node scripts/liens-suivis.mjs ./sortie partenaire COMPTA31  # lien + QR d'un partenaire
```

Ajouter une zone mesurée ailleurs (par exemple une future page de démo) : mettre `data-mesure="demo"` sur son
conteneur, ou appeler `mesurer("demo")` (src/components/Mesure.tsx).

## Limites connues

- Instagram et TikTok ouvrent les liens dans leur navigateur interne. Si le gérant s'inscrit plus tard depuis un autre
  navigateur, le canal n'est pas pré-rempli : sa réponse à la question d'inscription compense.
- Les compteurs anonymes ne relient pas une visite à un compte : le taux « visite → compte » par canal est un ordre
  de grandeur, pas un suivi individuel.
- Les robots déclarés et les navigateurs automatisés ne sont pas comptés. Un plafond de 600 événements par minute et
  par étape limite le gonflage volontaire.

## Mise en service

1. Appliquer `supabase/migrations/20261216170000_acquisition.sql` en production (éditeur SQL, puis inscrire la version
   dans `supabase_migrations.schema_migrations` comme les précédentes).
2. Fusionner la PR. Avant la migration, rien ne casse : le compteur ignore les erreurs, l'Admin affiche « mesure pas
   encore active », et le canal déclaré à l'inscription est gardé dans les métadonnées du compte puis recopié par la
   migration.
