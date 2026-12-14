# Mise en ligne de Cumul8 (préproduction du pilote)

> État au 13/12/2026 : étapes 1, 2 et 3 faites (Supabase Paris, Vercel, getcumul8.com). Migrations appliquées par l'éditeur SQL du tableau de bord. Reste l'étape 4 (SMTP) et les vérifications de l'étape 5. Détail dans `ETAT-PROJET.md`.

Durée estimée : 45 minutes. Aucun secret ne doit être envoyé dans le chat ni commité.
Les clés se collent uniquement dans les tableaux de bord Supabase et Vercel.

## 1. Supabase (base de données et comptes)

1. Sur https://supabase.com, créer une organisation, puis **New project** :
   - Nom : `cumul8-pilote`
   - Région : **West EU (Paris)** (ou Central EU (Frankfurt))
   - Mot de passe de base : générer un mot de passe fort et le garder dans un gestionnaire de mots de passe.
2. Passer l'organisation en **Pro** (25 $/mois) pour les sauvegardes quotidiennes : *Organization settings → Billing*.
3. *Authentication → Sign In / Providers → Email* : laisser **Confirm email** activé. Longueur minimale du mot de passe : 10.
4. *Authentication → URL Configuration* :
   - Site URL : l'adresse finale (ex. `https://cumul8.fr`, ou en attendant l'adresse `https://….vercel.app` donnée par Vercel à l'étape 2).
   - Redirect URLs : ajouter la même adresse suivie de `/**`.
5. *Authentication → Emails → Templates* : remplacer les modèles **Confirm signup** et **Reset password** par le contenu de
   `supabase/templates/confirmation.html` et `supabase/templates/recovery.html` (les liens doivent pointer vers `/auth/confirm`).
6. *Authentication → Emails → SMTP Settings* : à remplir dès que le domaine et Resend sont prêts (voir étape 4).
   Sans SMTP personnalisé, Supabase n'envoie que quelques emails par heure et uniquement aux membres de l'équipe : suffisant pour vos propres tests, pas pour inscrire des commerçants.
7. Appliquer le schéma depuis votre Mac (dossier du dépôt cloné) :
   ```bash
   npm ci
   npx supabase login            # ouvre le navigateur
   npx supabase link --project-ref <ID_DU_PROJET>   # l'ID figure dans l'URL du projet ; le mot de passe de base est demandé
   npx supabase db push          # applique les migrations du dossier supabase/migrations
   ```
   Alternative si vous préférez que je le fasse : dites-le, je lancerai ces commandes sur votre Mac (vous saisirez le mot de passe vous-même).
8. Récupérer pour Vercel (*Project Settings → API Keys / Data API*) : l'**URL du projet** et la **clé publishable** (ou « anon »).
   Ne jamais copier la clé `service_role` / `secret` : l'application n'en a pas besoin.

## 2. Vercel (hébergement HTTPS)

1. Sur https://vercel.com, créer un compte avec GitHub, puis **Add New → Project** et importer `caddoum-hue/cumul8`.
2. Variables d'environnement (Production et Preview) :
   | Nom | Valeur |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | clé publishable / anon |
   | `NEXT_PUBLIC_SITE_URL` | adresse publique (ex. `https://cumul8.fr` ou l'adresse `.vercel.app`) |
3. **Deploy**. La région des fonctions est fixée à Paris (`cdg1`) par `vercel.json`.
4. Passer l'équipe en **Pro** (20 $/mois) avant d'accueillir de vrais commerces : le plan Hobby est réservé à un usage non commercial.
5. Si l'adresse change (domaine ajouté), mettre à jour `NEXT_PUBLIC_SITE_URL`, redéployer, et mettre à jour l'étape 1.4.

## 3. Domaine (recommandé avant le pilote)

1. Acheter le domaine chez le registraire de votre choix (ou via Vercel).
2. Vercel → *Project → Settings → Domains* : ajouter le domaine et suivre les instructions DNS.
3. Mettre à jour `NEXT_PUBLIC_SITE_URL` (Vercel) et la Site URL (Supabase), puis redéployer.
   Important : les affiches imprimées contiennent cette adresse. Imprimez-les **après** avoir fixé le domaine définitif.

## 4. Emails techniques (Resend, gratuit jusqu'à 3 000 emails/mois, 100/jour)

1. Créer un compte sur https://resend.com et ajouter le sous-domaine d'envoi `notif.getcumul8.com`, région Irlande (eu-west-1).
   Un sous-domaine isole la réputation d'envoi et ne touche pas à la messagerie Namecheap Private Email de `getcumul8.com`.
2. Namecheap → *Domain List → Manage → Advanced DNS* : ajouter les enregistrements donnés par Resend (DKIM en TXT, SPF en TXT et MX sur `send.notif`, DMARC conseillé), puis cliquer *Verify* dans Resend.
3. Resend → *API Keys* : créer une clé « Sending access » limitée au domaine. Elle n'est affichée qu'une fois : la coller directement dans Supabase, jamais dans un chat ni dans le dépôt.
4. Supabase → *Authentication → Emails → SMTP Settings* : activer, expéditeur `no-reply@notif.getcumul8.com`, nom `Cumul8`, hôte `smtp.resend.com`, port `465`, utilisateur `resend`, mot de passe = la clé API.
5. Supabase → *Authentication → Emails → Templates* : coller `supabase/templates/confirmation.html` (« Confirm signup ») et `supabase/templates/recovery.html` (« Reset password ») avec les sujets de `supabase/config.toml`. Les images viennent de `/marque/email/` sur le site.
6. Supabase → *Authentication → Rate Limits* : « Rate limit for sending emails » à 30 par heure (suffisant pour le pilote).

## 5. Vérifications après mise en ligne (à faire ensemble)

- [ ] Inscription gérant : l'email de confirmation arrive et le lien ouvre `/manager`.
- [ ] Création et activation d'un établissement de test ; impression de l'affiche A5 à 100 %.
- [ ] iPhone (Safari) : scan de l'affiche avec l'appareil photo, création de la carte, ajout à l'écran d'accueil.
- [ ] Android (Chrome) : même parcours.
- [ ] Téléphone du vendeur : scanner caméra, tampon, cadeau, remise ; refus de la caméra puis code à 6 chiffres.
- [ ] Récupération de la carte sur un second téléphone avec le code.
- [ ] Mode avion pendant un tampon : message d'échec puis nouvelle tentative sans double tampon.

## Retour arrière

- Application : Vercel → *Deployments* → choisir le déploiement précédent → **Promote to Production**.
- Base : les migrations ne suppriment aucune donnée. En cas d'incident, restauration depuis la sauvegarde quotidienne Supabase (*Database → Backups*), voir `docs/SAUVEGARDE.md`.
