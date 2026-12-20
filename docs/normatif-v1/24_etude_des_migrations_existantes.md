# Chapitre 24 — Étude des migrations existantes

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **MIG-001** — Monarque Connect est cas d'étude prioritaire : analyser données d'identité, JWT, refresh, org/establishment tenant, sessions, rôles et points d'intégration; **aucune modification de son dépôt**.
- **MIG-002** — Étudier stratégie dual issuer/bridging/shadow validation ou cutover, avec lien UUID Monarque ↔ principal local; aucun auto-link par email et aucune migration en masse sans ADR spécifique.
- **MIG-003** — THYSLO futur : adultes comptes globaux Auth; enfants/profils/parental rights et consentement dans app, sans exiger de vrais comptes enfants en Auth.
- **MIG-004 [PRIORITÉ REPORTÉE]** — Contrat MIC à étudier après le pilote SIPER ; SIPER est le premier pilote G7 après Auth G6 selon les décisions 17–18. Pour MIC : API Rust headless et BFF Leptos, permissions OWNER locales, pas de credentials locaux.
- **MIG-005** — Les produits existants peuvent conserver auth existante jusqu'à migration approuvée; aucune rupture de sessions sans plan et tests.
- **MIG-006** — Chaque migration requiert cartographie ID, conflict resolution, rollback, tests de non-régression et décision explicite du propriétaire.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
MIG-T01: rapport de compatibilité Connect sans commit Connect; MIG-T02: email identique ne fusionne pas; MIG-T03: rollback simulé en test.

## Limites / décisions encore à prouver
G3 : lecture seule du projet Connect; ne pas développer MIC avant G6.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
