# Chapitre 26 — Définition V1 et roadmap

## Convention et périmètre
**Statut : PROJET NORMATIF À APPROUVER EN G1 — 31/10/2026.** Les décisions sources demeurent adoptées, les détails proposés sont à approuver; aucune preuve de code, POC, benchmark ou gate acquise.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; objectif V1 avant 31/01/2027 non garanti.

## Exigences spécifiques
- **V1-001** — V1 complète et non MVP : IdP Keycloak sécurisé + plane NestJS Full API autonome + registre identités/clients, MFA/passkeys, SSO, récupération, fédération OIDC/SAML, approbations, accès globaux, délégations, audit, outbox, runbooks, console facultative client.
- **V1-002** — Interfaces FR/EN incluant pages de connexion Keycloak et console; JWT issuer/aud et scopes, API REST/OpenAPI et clients de référence doivent fonctionner sans frontend de produit.
- **V1-003** — Priorité exécution : G0/G1 docs → G2 POC → G3 étude Connect → G4 infra/sécurité → G5 autorisation propriétaire → code V1 Auth → G6 qualifié → code MIC → G7 pilote réel MIC.
- **V1-004** — Fonctionnalités exclues : Google/Apple social login, SMS OTP obligatoire, SCIM public, portail partenaire libre-service, multi-region actif-actif, migration massive produits anciens, billing de clients.
- **V1-005** — Cible avant 31/01/2027 pour Auth V1, non contractuelle; aucun serveur supplémentaire payé avant mars, OPS-102 non obtenu sans exception et preuves.
- **V1-006** — Le support iOS est contractuellement prévu mais ne peut pas être marqué VERIFIED avant essais représentatifs; autres plateformes déclarées supportées seulement sur preuve.
- **V1-007** — Release technique et état conformité juridico-opérationnelle sont suivis distinctement ; aucun SLA inventé, aucune fonctionnalité future activée en douce.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
V1-T01: checklist complète par fonction et sécurité; V1-T02: toutes APIs opèrent sans console; V1-T03: tests G6 validés et risques ouverts visibles.

## Limites / décisions encore à prouver
Le cahier complet G1 n'est pas équivalent à un feu vert G5. Aucun code avant G5.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
