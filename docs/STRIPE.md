# Activer Stripe (mode test, puis production)

État (15/12/2026) : compte Stripe « Cumul8 » en **mode test**, branché en production sur getcumul8.com (`BILLING_ENABLED=true`, clés sk_test). Paiement test 4242 → webhook → abonnement affiché : OK. Aucun encaissement réel possible tant que les clés live ne sont pas posées.
La souscription reste masquée si `BILLING_ENABLED` n'est pas `true`.

## Mode test (gratuit)
1. Créer un compte Stripe, rester en **mode test**.
2. *Catalogue de produits* : créer le produit « Cumul8 » avec deux prix récurrents, sans TVA (franchise en base, art. 293 B du CGI ; ne pas activer Stripe Tax) :
   - 19,90 € par mois ;
   - 199,00 € par an.
   Noter les identifiants `price_…`.
3. *Développeurs → Webhooks* : ajouter le point de terminaison `https://VOTRE-DOMAINE/api/stripe/webhook` avec les événements
   `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`,
   `invoice.payment_failed`, `charge.refunded`. Noter le secret de signature `whsec_…`.
4. *Paramètres → Facturation → Portail client* : activer la résiliation et le changement de formule.
5. Vercel → variables d'environnement (serveur, jamais `NEXT_PUBLIC_`) : `STRIPE_SECRET_KEY` (sk_test_…), `STRIPE_WEBHOOK_SECRET`,
   `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`, `SUPABASE_SERVICE_ROLE_KEY` (utilisée uniquement par le webhook), puis `BILLING_ENABLED=true`
   **seulement sur la préproduction de test**.
6. Tester avec la carte de test Stripe `4242 4242 4242 4242`, puis l'échec de paiement, la résiliation via le portail et un remboursement.

## Avant tout encaissement réel
- *Paramètres → Facturation → Factures* : ajouter en pied de facture « TVA non applicable, art. 293 B du CGI », le nom « Prénom Nom EI », le SIRET et l'adresse. Indiquer les pénalités de retard et l'indemnité de 40 €.
- *Paramètres → Facturation → Abonnements et emails* : activer l'email de rappel avant renouvellement des abonnements annuels (30 jours), promis par les CGV (article 6).
- Statut de TVA confirmé par Kader (factures adaptées), CGV B2B validées, parcours de vente hors établissement validé juridiquement.
- Passage en clés live et nouveau secret de webhook. Rapprochement mensuel : Admin « Encaissé net » vs tableau de bord Stripe.

## Garanties déjà en place
- Signature vérifiée sur le corps brut ; corps modifié ou signature absente → 400.
- Déduplication par identifiant d'événement ; événements en retard ignorés (horodatage).
- L'abonnement n'est jamais activé par la page de retour, uniquement par le webhook.
- MRR HT = mensuels actifs + annuels actifs / 12, hors démo.
