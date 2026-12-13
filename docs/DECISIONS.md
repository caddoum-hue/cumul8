# Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 12/12/2026 | Projet initialisé de zéro (dépôt vide) : Next.js 16.5.1, React 19.3, Supabase JS 2.120, versions figées (`-E`). | Stack par défaut du cahier des charges. |
| 12/12/2026 | Toutes les écritures passent par des fonctions SQL `SECURITY DEFINER` ; aucun droit INSERT/UPDATE/DELETE pour `anon`/`authenticated`. RLS activée sur toutes les tables, lecture limitée aux membres. | Ne jamais faire confiance au navigateur ; isolation par établissement prouvée en base. |
| 12/12/2026 | Aucune clé de service dans l'application : le serveur Next n'utilise que la clé anonyme + la session de l'utilisateur. | Limiter l'impact d'une fuite. |
| 12/12/2026 | Registre `loyalty_events` immuable (trigger qui refuse UPDATE/DELETE, même pour un super-utilisateur). Corrections par écriture compensatoire. | Intégrité des tampons et traçabilité. |
| 12/12/2026 | Idempotence : clé générée par le navigateur du vendeur, conservée en cas d'échec réseau, unique par établissement. Verrou `FOR UPDATE` sur la carte. | Double clic, coupure réseau, scans concurrents. |
| 12/12/2026 | Délai anti double scan par établissement (120 s par défaut), mesuré avec l'horloge réelle après verrou. Dérogation réservée au gérant, motif obligatoire, journalisée. | Cahier des charges. |
| 12/12/2026 | Trois secrets séparés par carte : consultation (cookie httpOnly), présentation (QR « C8:… », renouvelé à chaque ouverture, valable 12 h), récupération (code 16 caractères). Tous hachés SHA-256. | Le QR ne donne aucun droit de gestion ; la récupération révoque tout. |
| 12/12/2026 | Le lien privé et le lien d'invitation portent le secret dans le fragment `#`, jamais envoyé au serveur dans l'URL. En-tête `Referrer-Policy: no-referrer`. | Secrets hors logs et référents. |
| 12/12/2026 | Code manuel à 6 chiffres valable 3 min ; 5 erreurs max par vendeur et par 10 min. Les échecs sont comptés sans lever d'exception (sinon le compteur serait annulé). | Alternative à la caméra, résistante au devinage. |
| 12/12/2026 | Seuil et cadeau verrouillés après le premier tampon ; texte de l'achat éligible et conditions modifiables (nouvelle version). | Migration équitable des progressions non implémentée en V1. |
| 12/12/2026 | Annulation d'un tampon : si le cycle est à 0, annule le dernier cadeau disponible ; refusée si les cadeaux concernés ont été utilisés. | Cohérence avec les cadeaux remis. |
| 12/12/2026 | Fin d'essai : plus de nouveaux tampons ni de nouvelles cartes, les cadeaux acquis restent utilisables. Pas de facturation tant que Stripe n'est pas branché. | Aucun débit en mode pilote. |
| 12/12/2026 | Invitations : pas d'envoi d'email tant que le SMTP n'est pas configuré ; le gérant transmet le lien lui-même. | Pas d'envoi réel sans autorisation. |
| 12/12/2026 | Pas de redirection automatique de la page publique vers la carte : bouton « Ouvrir ma carte ». | Ne pas masquer le code de récupération juste après la création. |
| 12/12/2026 | Admin = drapeau `is_platform_admin` posé à la main en base **et** session MFA `aal2`, vérifiés dans chaque fonction. | Aucun rôle privilégié auto-attribuable ; MFA exigée par le cahier des charges. |
| 12/12/2026 | Rôle commercial attribué par Admin à un compte existant ; prospects visibles par leur seul commercial ; « payant vérifié » réservé à Admin ; attribution verrouillée dès « pilote ». | Séparation des dossiers et prévention des litiges. |
| 12/12/2026 | Commissions : pas de barème actif ni de calcul automatique. | Contrat commercial non validé. |
| 12/12/2026 | Stripe : webhook signé vérifié sur le corps brut, déduplication par identifiant d'événement, désordre géré par horodatage, souscription masquée tant que `BILLING_ENABLED` ≠ `true`. Seul le webhook utilise la clé service. | Aucune activation sur redirection, aucun débit en mode pilote. |
| 13/12/2026 | Wallets : routes serveur avec la clé service, limitées aux fonctions `wallet_*` accordées au seul `service_role`. Le QR du pass et le jeton Apple sont dérivés de `WALLET_SECRET` (HMAC) et du numéro de série, donc rien n'est stocké en clair. | Apple et Google appellent sans session utilisateur ; le pass doit pouvoir être régénéré à l'identique. |
| 13/12/2026 | QR du pass fixe (« C8W: »), sans durée de 12 h, révoqué lors d'une récupération (le pass est alors annulé). | Un pass Wallet ne peut pas renouveler son QR à chaque ouverture. Le QR ne sert qu'au comptoir du commerce et ne donne aucun droit de gestion. |
| 13/12/2026 | Signature `.pkpass` (CMS) et archive ZIP écrites sans dépendance, avec `node:crypto` et `node:zlib`. Appels Google en REST via `fetch`. | Pas de nouvelle dépendance, et pas de conflit avec la refonte visuelle en cours. Signature vérifiée par openssl dans les tests. |
| 13/12/2026 | Mise à jour du Wallet après la réponse au comptoir (`after()`), avec marquage en base, reprise sur échec et tâche quotidienne. | Le comptoir n'attend jamais Apple ou Google ; la base fait foi. |
