# Cumul8

Carte de fidélité à tampons sur téléphone pour commerces indépendants (pilote Toulouse, décembre 2026).
Next.js 16 (App Router, TypeScript strict) + Supabase (PostgreSQL, Auth, RLS).

## Démarrer en local (gratuit)

Prérequis : Node 22+, Docker.

```bash
npm ci
npm run db:start            # Supabase local (Postgres, Auth, Mailpit). Voir note Docker ci-dessous.
npx supabase db reset       # applique les migrations depuis une base vide
cp .env.example .env.local  # puis coller la clé anonyme affichée par `npx supabase status`
npm run dev                 # http://localhost:3000
```

Emails locaux (confirmation d'inscription, mot de passe oublié) : http://127.0.0.1:54324 (Mailpit).

Note : si le registre d'images par défaut de Supabase est inaccessible, lancer avec
`SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io npm run db:start`.

## Vérifications

```bash
npm run typecheck && npm run lint
npm test                    # tests unitaires + tests en base (RLS, droits, concurrence) — nécessite db:start
npm run build && npx playwright test   # parcours navigateur (Chrome), lance `npm run start`
CAPTURES=1 CAPTURES_DIR=captures npx playwright test captures   # captures d'écran
```

## Parcours livrés (tranche 1)

| Qui | URL | Rôle |
|---|---|---|
| Gérant | `/inscription`, `/connexion`, `/mot-de-passe-oublie` | Compte avec email vérifié |
| Gérant | `/manager` → `/manager/[id]` | Établissement, programme, apparence, délai anti double scan, équipe, mouvements et annulations |
| Gérant | `/manager/[id]/affiche` | Affiche A5 imprimable avec QR public |
| Gérant + employé | `/manager/[id]/scan` | Scanner caméra ou code à 6 chiffres, tampon, remise du cadeau |
| Employé | `/invitation#t=…` | Rejoindre une équipe (lien à usage unique, 7 jours, lié à l'email) |
| Client | `/e/[slug]` → `/e/[slug]/carte` | Créer/ouvrir sa carte (aucun compte), QR individuel, progression en direct |
| Client | `/e/[slug]/recuperer`, `/carte#k=…` | Récupération par code secret ou lien privé |

## Structure

- `supabase/migrations/` : schéma, RLS, fonctions métier (seules portes d'écriture).
- `src/app/` : pages et Server Actions. `src/lib/` : clients Supabase, erreurs, validation.
- `tests/unit`, `tests/db`, `tests/e2e`.
- `docs/DEPLOIEMENT.md` : mise en ligne pas à pas (Supabase, Vercel, domaine, emails).
- `docs/ADMIN.md` : désigner l'administrateur, commerciaux, désactivation.
- `docs/STRIPE.md`, `docs/SAUVEGARDE.md`, `docs/GUIDE-VENDEUR.md`, `docs/SCRIPT-DEMO-60S.md`, `docs/SUIVI-PILOTES.md`.
- `docs/DECISIONS.md` : journal des décisions. `ETAT-PROJET.md` : état d'avancement.

## Fichiers de marque

Identité officielle (13/12/2026) dans `public/marque/` : logotype clair et sombre, mascotte (salut, fête, dodo), icône.
Composants `Logo` et `Mascotte` dans `src/components/Logo.tsx`. Palette et police : en tête de `src/app/globals.css`.

## Retour arrière

Chaque migration est versionnée. En local : `npx supabase db reset` recrée la base depuis zéro.
Application : redéployer le commit précédent (aucune donnée n'est stockée côté application).
