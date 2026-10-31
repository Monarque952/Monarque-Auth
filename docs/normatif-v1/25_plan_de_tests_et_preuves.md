# Chapitre 25 — Plan de tests et preuves

## Convention et périmètre
**Statut : PROJET NORMATIF À APPROUVER EN G1 — 31/10/2026.** Les décisions sources demeurent adoptées, les détails proposés sont à approuver; aucune preuve de code, POC, benchmark ou gate acquise.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; objectif V1 avant 31/01/2027 non garanti.

## Exigences spécifiques
- **TST-001** — Tests G2 POC Keycloak : OIDC discovery, code+PKCE, SSO, passkeys/MFA, sujets pairwise, fédération OIDC/SAML, clés/JWKS, logout, recovery; reporter environnements, versions et résultats.
- **TST-002** — Tests V1 sans frontend Next.js : créations/revocations comptes et clients, approvals, access grants, outbox, audit, fédérations, incident, backup via REST/CLI; OpenAPI contract tests.
- **TST-003** — G6 clients de référence indépendants MIC : Web BFF, Android, Windows/Linux desktop et M2M testés. iOS/iPad **non vérifié** sans appareil/environnement représentatif, interdiction de prétendre support validé.
- **TST-004** — Sécurité négative : token mauvaise audience, Issuer, expiration, alg, replay, passkey phishing, OTP recovery abuse, admin escalation, SSRF, BOLA, email duplication, rollback, loss node, failover.
- **TST-005** — Tests de performance avec charge paramétrée (comptes réels inconnus); mesurer p50/p95/p99, CPU/RAM/jvm, saturation DB et impact sur autres apps VPS partagé.
- **TST-006** — Chaque test porte version, environnement, fixtures fictives, exécution CI, logs expurgés, artefacts et statut PASS/FAIL/BLOCKED. Ne jamais déclarer preuve inexistante.
- **TST-007** — Aucune vulnérabilité critique/haute non résolue sans exception formalisée. G6 pas déclaré atteint sans restauration et essais protocolaires.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
TST-T01: matrice 100% scénarios de sécurité bloquants tracés; TST-T02: tests API sans GUI; TST-T03: restauration mesurée; TST-T04: iOS explicitement non revendiqué.

## Limites / décisions encore à prouver
La date cible 31/01/2027 ne dispense ni de tests G6 ni de l'amendement OPS-102.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
