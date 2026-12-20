# Chapitre 01 — Vision, périmètre et exclusions

## Convention de statut
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **SCP-001** — Monarque Auth est le service IAM commun du groupe; la première intégration applicative est SIPER. Les clients humains PKCE et service M2M nécessaires au contrat SIPER sont inclus; les partenaires et plateformes non utilisées par SIPER sont ajoutés seulement dans une portée ultérieure.
- **SCP-002** — Première livraison SIPER : SSO OIDC pour le client retenu, authentification humaine avec e-mail vérifié, facteurs et récupération, identifiant global UUID, client et grants SIPER, control plane Full API, audit, opérations et preuves G6. Passkeys, fédération, clients natifs et langues/plateformes ne sont qualifiés que s'ils sont inclus dans le parcours SIPER retenu; les extensions attendent une décision ultérieure.
- **SCP-003** — Moteur IAM Keycloak et control plane NestJS/TypeScript restent séparés. Tout service métier garde rôles, organisations, ressources et données métier : pas de centralisation métier.
- **SCP-004** — Hors V1 : fournisseur OAuth maison, SMS OTP obligatoire, connexion sociale Google/Apple, portail partenaire libre-service, SCIM public, migration massive d'apps, multi-région actif-actif et billing Auth.
- **SCP-005** — Ordre séquentiel : Auth SIPER-first après G5, qualification G6, pilote SIPER G7, puis MIC après validation SIPER ; pas de développement MIC en parallèle.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
SCP-T01: un nouveau client sans approbation ne s'enregistre pas; SCP-T02: MIC n'obtient aucun droit métier par seul login.

## Point ouvert ou limite
Nombre d'utilisateurs et capacité simultanée : UNKNOWN, dimensionnés par mesures.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
