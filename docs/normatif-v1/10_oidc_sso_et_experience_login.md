# Chapitre 10 — OIDC, SSO et expérience login

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **SSO-001** — Point de connexion public unique `auth.monarquegrp.com`, nom et identité de l'app déterminés depuis `client_id` approuvé; pas de logo libre injecté en URL.
- **SSO-002** — Flux Authorization Code, PKCE, state/nonce et vérification issuer; tokens dans BFF Web backend, pas localStorage. Le login central peut utiliser les pages IAM Keycloak, sans dépendance à console Next.js.
- **SSO-003** — Parcours FR/EN dès V1 avec switch de langue sans casser état OAuth; messages d'erreur ne révèlent pas si email existe.
- **SSO-004** — SSO porte sur navigateur/sessions compatibles, ne promet aucune connexion silencieuse universelle entre appareils distincts.
- **SSO-005** — Risque élevé/step-up : exiger auth_time/acr/amr selon contrat testé, rebond auth contrôlé et reprise sûre du flux client.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
SSO-T01: 2 applications et même navigateur SSO selon politique; SSO-T02: navigateur différent sans cookie ne réutilise pas la session; SSO-T03: changement langue conserve flow; SSO-T04: logo spoof refusé.

## Point ouvert ou limite
Domaine DNS et certificat non encore créés/vérifiés.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
