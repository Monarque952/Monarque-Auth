# Chapitre 11 — Jetons, clés et validation

## Convention de statut
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **TOK-001** — Access token court (5 min cible), signé par Keycloak; API consommatrice vérifie iss/aud/exp/nbf/signature et clés JWKS correctes, refuse alg none, ID token, token autre API.
- **TOK-002** — Monarque UUID est attribut métier explicitement exposé aux clients autorisés si nécessaire, pas une hypothèse que `sub` Keycloak demeure stable entre secteurs/fédérations.
- **TOK-003** — JWKS rotation `kid` avec cache TTL borné, refresh sur nouvelle clé et refus si échec sécuritaire; aucune confiance implicite à endpoint fourni dans token non vérifié.
- **TOK-004** — Scopes/claims minimisés; éviter PII dans JWT destinés à APIs autres que nécessaire, jamais mot de passe, secret MFA, référence serveur interne sensible.
- **TOK-005** — Introspection/statut frais pour actions sensibles selon politique; JWT validé hors ligne peut rester utilisable jusqu'à expiration après révocation globale, jamais promettre révocation instantanée.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
TOK-T01: token mauvaise audience ou issuer, expiré, corrompu rejeté; TOK-T02: rotation JWKS sans indisponibilité prolongée; TOK-T03: key compromise runbook testé; TOK-T04: siper:access absent sans grant et retiré après révocation, siper:service réservé au client_credentials, aucun rôle RH/organisation/établissement injecté par Auth.

## Point ouvert ou limite
Cibles temporelles de jetons révisables après G2/G6 et performances.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
