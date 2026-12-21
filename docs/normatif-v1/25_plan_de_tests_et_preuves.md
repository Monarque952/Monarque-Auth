# Chapitre 25 — Plan de tests et preuves

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **TST-001** — Tests G2 SIPER-first : OIDC discovery, code+PKCE, SSO, facteurs retenus, sujets pairwise, clés/JWKS, logout et recovery; fédération OIDC/SAML seulement si retenue dans une extension; reporter environnements, versions et résultats.
- **TST-002** — Tests de toutes les API de contrôle du périmètre SIPER sans frontend Next.js : provisionnement, suspensions/révocations, clients, access grants, outbox et audit via REST/CLI; OpenAPI contract tests.
- **TST-003** — G6 qualifie le client humain retenu pour SIPER, incluant un BFF web si un client web est livré, et le flux client_credentials backend exigé par le contrat. Toute autre plateforme, dont iOS, reste non qualifiée et non revendiquée.
- **TST-004** — Sécurité négative : token mauvaise audience, Issuer, expiration, alg, replay, client_credentials révoqué ou usurpé, service token utilisé comme humain, passkey phishing si retenue, recovery abuse, admin escalation, SSRF, BOLA/tenant croisé, email duplication, rollback, perte de nœud et failover.
- **TST-005** — Tests de performance avec charge paramétrée (comptes réels inconnus); mesurer p50/p95/p99, CPU/RAM/jvm, saturation DB et impact sur autres apps VPS partagé.
- **TST-006** — Chaque test porte version, environnement, fixtures fictives, exécution CI, logs expurgés, artefacts et statut PASS/FAIL/BLOCKED. Ne jamais déclarer preuve inexistante.
- **TST-007** — Aucune vulnérabilité critique/haute non résolue sans exception formalisée. G6 pas déclaré atteint sans restauration et essais protocolaires.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue et état Phase 2
TST-T01: matrice 100% scénarios de sécurité bloquants tracés — encore ouverte. TST-T02: smoke HTTP des opérations Full API sans GUI — PASS synthétique en Phase 2, qualification provider/G6 encore ouverte. TST-T03: restauration mesurée — non exécutée. TST-T04: iOS explicitement non revendiqué.

## Limites / décisions encore à prouver
Le recentrage SIPER-first ne dispense ni de tests G6 ni de la règle OPS-102.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
