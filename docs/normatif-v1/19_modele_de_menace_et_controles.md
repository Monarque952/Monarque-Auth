# Chapitre 19 — Modèle de menace et contrôles

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **SEC-201** — Threat model STRIDE par frontières public OIDC, admin privé, Keycloak, plane, DB, SMTP, application tierce et opérateur SSH.
- **SEC-202** — Contrôles obligatoires : TLS, PKCE, state/nonce, anti open redirect, CSP/CSRF, rate limits, anti credential stuffing, MFA phishing-resistant admin, journaux expurgés, données chiffrées en transit/au repos selon classification.
- **SEC-203** — Administration Keycloak REST et console : inaccessible publiquement; réseau privé/VPN, aucun bypass basé sur client IP non authentifiée; secrets/clefs chiffrés et rotations contrôlées.
- **SEC-204** — Échecs OIDC/fédération/JWKS/logout/backup/db doivent refuser les opérations à risque plutôt que dégrader vers auth faible.
- **SEC-205** — Hostinger serveur partagé : isoler runtime/service/accounts, volumes, db users, memory/CPU, pare-feu et backups, pour éviter effet de compromission latérale HappiGuest ↔ Auth.
- **SEC-206** — Tests authz IDOR/BOLA, SSRF/outbound IdP metadata, injection, account takeover/recovery, token replay et mauvais aud/iss/alg, redirections, supply chain, secret leaks.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
SEC-T01: tests négatifs complets de la matrice; SEC-T02: phishing MFA privilégié; SEC-T03: ports DB et admin non accessibles depuis Internet; SEC-T04: simulation récupération/clé compromise.

## Limites / décisions encore à prouver
Objectif OWASP ASVS 5.0 L2 pour surfaces applicatives comme référence de contrôles, pas certification.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
