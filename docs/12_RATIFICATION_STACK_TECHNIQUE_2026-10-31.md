# 12 — Ratification de la stack Monarque Auth

**Date : 31 octobre 2026**
**Statut : [VALIDÉ — CHOIX D'ARCHITECTURE]**
**Autorité : confirmation explicite du propriétaire du projet.**

## Décision définitive
- **Keycloak** demeure le moteur IAM spécialisé et auto-hébergé, sans fork prévu : identités techniques, authentification, passkeys/WebAuthn, MFA, SSO et protocoles.
- Le **control plane Monarque Auth** demeure propriétaire, en **TypeScript / NestJS**, architecture monolithe modulaire : identité globale durable, registre des applications, approbations, délégations, accès globaux, audit et administration.
- **PostgreSQL séparés** pour Keycloak et le control plane, sans accès direct au schéma interne de Keycloak depuis l'application.
- **MonarQue Investment Circle** demeure un client/app métier **en Rust**, Axum API headless et Leptos SSR/BFF, consommant OIDC et tenant ses invitations, memberships et droits métier.
- Le rôle MIC `OWNER` (Président–Super Admin) n'octroie pas de rôle global `realm-admin` Keycloak.
- Aucun développement d'un IdP/OAuth complet maison en Rust n'est retenu ; aucune conversion du control plane Auth vers Rust n'est retenue.

## Motifs de choix
- Les interfaces publiques d'intégration Keycloak et les protocoles standard permettent d'isoler le moteur des applications consommatrices.
- Les décisions précédentes ARCH-001/ARCH-002 et les frontières ARCH-003/ARCH-004 sont conservées : changer de langage du control plane n'a pas d'avantage démontré dans les mesures disponibles pour ce projet.
- L'homogénéité des langages entre deux dépôts ne justifie pas, à elle seule, la modification de la stack Auth.
- Les performances, le coût d'exploitation, les ressources et la maintenabilité ne sont **pas validés par benchmark** à ce stade. Le choix ne prétend pas qu'une stack surpasse universellement l'autre.

## Conditions non levées
1. Compléter et approuver les spécifications normatives 00–27 et les gates G0–G5 **avant code Auth**, conformément à `AGENTS.md`.
2. Qualifier Keycloak, sa version corrigée, les configurations, la sécurité, les clients OIDC et l'exploitation avec preuves reproductibles.
3. Respecter les objectifs de haute disponibilité de la production multi-app définis par OPS-102/103, sous réserve de mesures et d'arbitrage documenté.
4. Qualifier en G6 la livraison Auth centrée SIPER, puis réaliser le premier pilote réel SIPER en G7 ; MIC vient ensuite selon les décisions postérieures `docs/17` et `docs/18`.
5. Les vérifications de conformité applicables demeurent distinctes de la ratification technique.

## Hiérarchie et références
- `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` : ARCH-001 à ARCH-004, ARCH-005, PROTO, SEC, OPS.
- `docs/09_CRITERES_DE_QUALIFICATION_V1.md` : gates et critères de preuve.
- `docs/10_INTEGRATION_MONARQUE_INVESTMENT_CIRCLE.md` : contrat inter-projets.
- `docs/11_AMENDEMENT_G7_PILOTE_MIC.md` : amendement historique MIC, priorité remplacée par `docs/17` et `docs/18`.
- Dépôt MIC : https://github.com/jupi-z/MonarQue-Investment-Circle-

**La présente ratification n'autorise pas à marquer un service IMPLEMENTED, VERIFIED ou PRODUCTION_APPROVED sans preuves.**
