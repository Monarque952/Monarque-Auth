# Chapitre 17 — Contrats API publics et administration headless

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **API-001** — Control plane est un processus NestJS API autonome sans Next.js; toute opération de gouvernance est réalisable via API REST sur réseau autorisé, CLI HTTP et clients service, sans interface.
- **API-002** — API OpenAPI 3.1 versionnée `/api/v1`, `application/problem+json` RFC9457, erreurs uniformisées, pagination curseur, limites rate/size, IDs opaques, correlation ID, idempotency keys sur mutations critiques.
- **API-003** — Familles de la baseline SIPER-first : `/identities` (provisionnement/lookup/états), `/applications`, `/applications/{id}/clients`, `/access-grants`, `/operations`, `/audit` et santé privée. Contrat OpenAPI 3.1 approuvé en G1. Liens génériques, approbations additionnelles, délégations, fédérations, incidents et partenaires restent des extensions hors portée initiale.
- **API-004** — Toutes les opérations sensibles sont auditables et contrôlées serveur; aucune route admin GET public par erreur; scopes/actions minimaux; interdiction de fournir mot de passe brut ou credential dans réponse API.
- **API-005** — Console Next.js et tout futur autre client appellent ces mêmes endpoints, jamais SQL plane ni Keycloak Admin REST depuis navigateur. Adaptateur plane→Keycloak utilise Admin REST supporté et compte de service limité.
- **API-006** — API versionnement et dépréciation cible 12 mois de compatibilité lorsqu'applicable, exception corrections sécurité; OpenAPI contract tests CI avant fusion.
- **API-007** — Rôle d'administration d'urgence utilisable sans GUI via procédure sécurisée distincte, non pas route `/bypass` publique.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
API-T01: arrêt et absence build Next.js, tous workflows V1 disponibles via curl/client HTTP contrôlé; API-T02: refus 401/403/404 sans fuite; API-T03: même idempotency-key répété sans double effet; API-T04: changement schéma compatible.

## Limites / décisions encore à prouver
Le contrat OpenAPI 3.1 de la baseline SIPER-first est approuvé en G1. Les routes OIDC standards sont fournies par Keycloak; l'API de contrôle ne les réimplémente pas. Les extensions hors portée restent soumises à ADR avant leur développement.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
