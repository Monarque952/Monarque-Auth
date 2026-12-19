# Chapitre 15 — Autorisation hybride et politique de refus

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **POL-001** — Keycloak vérifie identité; control plane autorise accès central/clients; APIs métier vérifient leurs ressources; RBAC central et permissions métiers sont distincts.
- **POL-002** — Deny by default pour création d'app, grant global, délégation, association fournisseur et opérations d'urgence; décisions sensibles nécessitent step-up et audit.
- **POL-003** — Une API ne doit pas accepter ID Token comme access token, ni déduire membership de la seule présence `scope=openid`. Vérifier issuer/audience/expiration et état d'accès courant.
- **POL-004** — Trois états distincts GOV-101 : suspension globale, accès à une app, affiliation métier locale; aucune suppression implicite globale suite à une mesure locale.
- **POL-005** — Toute décision de permission possède acteur, action, resource, contexte, raison, version politique et id de corrélation; ne pas enregistrer PII brutes dans logs.
- **POL-006** — Les rôles délégués ne peuvent créer `realm-admin` et ne peuvent augmenter leur propre scope; revocation centralisée propage événements idempotents.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
POL-T01: refus accès cross-app, cross-tenant et BOLA; POL-T02: admin app tente auto-élévation → refus; POL-T03: suspension locale ≠ suspension globale.

## Limites / décisions encore à prouver
Matrice détaillée d'opérations par rôle à figer en G1, valider exécution en G6.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
