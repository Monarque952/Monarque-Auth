# Chapitre 22 — Observabilité, disponibilité et reprise

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **OPS-201** — Déploiement initial sur Debian KVM2 **partagé**, audit non destructif CPU/RAM/disque, ports, proxy, TLS, images et ressources libres; pas de nouveaux serveurs avant mars 2027.
- **OPS-202** — Un seul hôte est un point unique de panne : il ne satisfait pas OPS-102 (Keycloak ≥2 hôtes, DB HA, entrée sans SPOF); ne pas annoncer SLA 99,9% ni objectifs RPO 15min/RTO60min sans preuves.
- **OPS-203** — Monitoring santé IAM/plane, files outbox, débit login/refresh, p95/p99, erreurs, disque, mémoire JVM, DB, TLS, SMTP, dérive horloge, backups; alertes vers canal fiable.
- **OPS-204** — Sauvegardes chiffrées hors VPS primaire, bases Keycloak/plane + secrets config/procédure de restauration, WAL/PITR seulement si testé; restauration sur hôte isolé sans exposer production.
- **OPS-205** — Budget additionnel <100 USD/mois, prix réel des backups/outils à relever; aucun coût d'hébergement additionnel confirmé. Les futures 1–2 machines de mars sont projetées, pas acquises.
- **OPS-206** — Reprise : incident -> isoler -> préserver journaux -> restaurer -> vérifier cohérence issuer/UUID → revalider sessions/clefs → décision de réouverture. Runbook testable.
- **OPS-207** — Exception éventuelle pour production sur mono-hôte avec identités réelles demande décision propriétaire écrite séparée; G6 technique peut être testé sur comptes synthétiques.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
OPS-T01: restaurer indépendamment 2 DB, secrets et Keycloak sur environnement séparé; OPS-T02: coupure JVM/DB/proxy mesurée; OPS-T03: vérifier non-impact d'HappiGuest en préflight.

## Limites / décisions encore à prouver
Référence Keycloak https://www.keycloak.org/server/configuration-production ; disponibilité 99,9% et RPO/RTO cibles non mesurées.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
