# Emails envoyés par Cumul8

Deux circuits :

| Email | Envoyé par | Quand |
|---|---|---|
| Confirmation d'inscription, mot de passe oublié | Supabase (SMTP Resend, déjà en place) | à l'inscription, à la demande |
| Alerte « nouvelle demande de démo / d'aperçu » | l'application (API Resend) | à chaque formulaire, vers `ALERT_EMAIL` |
| Accusé de réception au prospect | l'application | si le prospect a laissé un email |
| Invitation d'un employé | l'application | quand le gérant crée l'invitation (le lien reste aussi affiché) |
| Bienvenue : 5 étapes, lien du guide, guide PDF joint | l'application | dès que le gérant confirme son adresse (jamais à un employé invité) |
| Relance de démarrage | l'application, tâche quotidienne de 10 h | 2 jours après l'inscription, une seule fois, si le commerce n'est pas créé, pas activé ou sans aucun tampon |
| Fin d'essai J-7, J-1, J0 | l'application, tâche quotidienne de 10 h (`/api/wallet/sync`) | une seule fois par type et par commerce, jamais pour un abonné ni un commerce de démo |

Le modèle de confirmation (`supabase/templates/confirmation.html`) se colle à la main dans Supabase → Authentication → Emails. Le guide joint est `public/guide-de-demarrage-cumul8.pdf` ; s'il ne peut pas être joint, l'email repart avec le lien seul. La relance demande la migration `20261223170000_relance_demarrage.sql`.

Expéditeur : `Cumul8 <no-reply@notif.getcumul8.com>`. Les réponses vont à `contact@getcumul8.com`.

## Mise en route (Kader, 10 minutes)

1. **Resend** : resend.com → API Keys → Create API Key. Nom « Cumul8 Vercel », permission *Sending access*, domaine `notif.getcumul8.com`. Copier la clé `re_…` (affichée une seule fois).
2. **Vercel** : projet cumul8 → Settings → Environment Variables → `RESEND_API_KEY` = la clé, environnement *Production* (et *Preview* si besoin), cochée *Sensitive*. Redéployer.
3. **Redirection vers Gmail** : Namecheap → Private Email → webmail ou tableau de bord de la boîte `contact@getcumul8.com` → Réglages → *Forwarding* (transfert) → ajouter l'adresse Gmail, garder une copie dans la boîte. Les alertes de demandes et les réponses des commerçants arriveront alors sur Gmail.
4. **Base** : appliquer `supabase/migrations/20261219080000_emails.sql` dans l'éditeur SQL Supabase, puis inscrire la version `20261219080000` dans `supabase_migrations.schema_migrations`.

Sans la migration, le site continue de fonctionner : formulaires (ancienne fonction), alertes et invitations partent ; seuls les rappels de fin d'essai attendent la migration.

## Vérifier

- Remplir le formulaire d'aperçu de getcumul8.com avec son propre email : alerte sur `contact@` (donc Gmail), accusé de réception sur l'adresse saisie.
- Resend → Emails : chaque envoi apparaît avec son statut.
- Réponse de la tâche quotidienne (`/api/wallet/sync`, journaux Vercel) : `"essai": { "sent": N, "failed": 0 }` et `"demarrage": { "sent": N, "failed": 0 }`.

## Limites du plan gratuit Resend

100 emails par jour, 3 000 par mois (partagés avec les emails d'inscription). Suffisant pour les premiers dizaines de commerces.
