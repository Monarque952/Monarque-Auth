# Chapitre 01 — Vision, périmètre et exclusions

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, cible 31/01/2027 non garantie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **SCP-001** — Monarque Auth est service IAM du groupe/LTEX accessible aux apps internes, partenaires explicitement approuvés et catégories Web/Android/iOS/Desktop/M2M.
- **SCP-002** — V1 comprend SSO OIDC, authentification humaine, passkeys, MFA, récupération, compte UUID, inscriptions selon app, fédération test, contrôle plane, registre clients, approbations, audit, full API, bilingue FR/EN, opérations et tests.
- **SCP-003** — Moteur IAM Keycloak et control plane NestJS/TypeScript restent séparés. Tout service métier garde rôles, organisations, ressources et données métier : pas de centralisation métier.
- **SCP-004** — Hors V1 : fournisseur OAuth maison, SMS OTP obligatoire, connexion sociale Google/Apple, portail partenaire libre-service, SCIM public, migration massive d'apps, multi-région actif-actif et billing Auth.
- **SCP-005** — Ordre séquentiel : Auth G6 en premier, MIC Rust uniquement ensuite, G7 MIC après; pas de développement en parallèle.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
SCP-T01: un nouveau client sans approbation ne s'enregistre pas; SCP-T02: MIC n'obtient aucun droit métier par seul login.

## Point ouvert ou limite
Nombre d'utilisateurs et capacité simultanée : UNKNOWN, dimensionnés par mesures.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
