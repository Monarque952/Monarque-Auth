# Chapitre 13 — Registre des applications et partenaires

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **APP-001** — Chaque application est créée via API centrale sécurisée après approbation, avec owner, environnement, état, catégorie de client OAuth, redirect URIs, audiences/scopes et preuve de domaine.
- **APP-002** — États DRAFT/PENDING_REVIEW/APPROVED/ACTIVE/SUSPENDED/RETIRED; l'activation exige configuration validée, tests protocolaires et traçabilité humaine. Aucun client auto-enregistré par utilisateur final.
- **APP-003** — Une application peut choisir mode PUBLIC, INVITATION ou APPROVAL pour accéder au compte global; l'accès métier reste local et ne découle pas de la seule présence du client.
- **APP-004** — Les partenaires sont approuvés individuellement et reçoivent sujets pairwise par défaut, scopes minimaux, quotas et audit. Pas de portail partenaire libre-service en V1.
- **APP-005** — Révocation d'une app retire son aptitude à lancer de nouveaux flows et révoque les sessions/refresh selon capacités; ne détruit pas les données métier détenues par cette app.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
APP-T01: client non validé ne peut obtenir tokens; APP-T02: redirection frauduleuse refusée; APP-T03: partenaire ne peut modifier app interne.

## Limites / décisions encore à prouver
Facturation et marketplace de clients OAuth explicitement hors V1.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
