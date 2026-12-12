# Sauvegarde, restauration et incident

## Sauvegardes
- **Supabase Pro** : sauvegarde quotidienne automatique, conservée 7 jours (*Database → Backups*). Chiffrée au repos par Supabase.
- **Copie hebdomadaire hors Supabase** (recommandée) depuis le Mac de Kader :
  ```bash
  npx supabase db dump --linked -f sauvegarde-schema.sql
  npx supabase db dump --linked --data-only -f sauvegarde-donnees.sql
  # chiffrer avant de stocker ailleurs, par exemple :
  zip -e cumul8-$(date +%F).zip sauvegarde-*.sql && rm sauvegarde-*.sql
  ```
  Le fichier contient les comptes gérants (emails) : ne jamais le stocker sans chiffrement.

## Test de restauration (obligatoire avant le pilote, puis une fois par mois)
1. Créer un projet Supabase de test (gratuit), appliquer le schéma : `npx supabase db push` sur ce projet.
2. Restaurer les données : `psql "<URL du projet de test>" -f sauvegarde-donnees.sql`.
3. Vérifier : nombre de cartes, de tampons et de cadeaux identique à la production ; une carte de test s'ouvre.
4. Noter la date et le résultat dans `ETAT-PROJET.md`. Supprimer le projet de test.

**État au 12/12/2026 : procédure écrite, pas encore exécutée (pas de projet de production).** Le pilote reste bloqué tant que ce test n'est pas fait.

## Incident
1. Constater : capture, heure, établissement concerné. Ne rien supprimer.
2. Contenir : Admin → désactiver l'établissement concerné si nécessaire (réversible), ou revenir au déploiement précédent (Vercel → *Promote to Production*).
3. Si des données ont fuité ou ont été perdues : prévenir les commerçants concernés ; en cas de violation de données personnelles, notification à la CNIL sous 72 h si un risque existe.
4. Corriger, retester, consigner l'incident et les mesures dans `docs/DECISIONS.md`.
