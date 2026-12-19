# Chapitre 14 — Identités profils et organisations métier

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **ORG-001** — Monarque Auth conserve uniquement UUID global et éventuellement attributs minimaux d'identité; chaque produit contrôle organisations, établissements, rôles et permissions métiers.
- **ORG-002** — Les liaisons `(issuer,subject) → app_local_principal` sont créées par l'app après politiques locales; e-mail et username ne sont pas clés étrangères durables.
- **ORG-003** — Un utilisateur multi-app peut avoir contextes et affiliations différents; Auth ne propage pas rôle OWNER d'Investment Circle vers Monarque Connect ni inversement.
- **ORG-004** — Changement email ou subject pairwise est traité par processus de liaison autorisée; aucune fusion automatique et aucune jointure cross-DB métier.
- **ORG-005** — Suppression ou suspension d'un compte global génère avis/événement avec contrat; chaque application exécute conservation/révocation selon son autorité et obligations.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
ORG-T01: utilisateur app A sans droit app B refusé; ORG-T02: cross-tenant séparé; ORG-T03: suppression email ne cascade pas vers docs métiers.

## Limites / décisions encore à prouver
Cas Monarque Connect : étude sans migration active avant ADR propre.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
