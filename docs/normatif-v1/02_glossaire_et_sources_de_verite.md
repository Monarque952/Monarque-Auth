# Chapitre 02 — Glossaire et sources de vérité

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **GLO-001** — Person: être humain; Account: principal central IAM; Credential: facteur vérifié par Keycloak; Monarque UUID: référence globale immuable contrôlée par Monarque; issuer+subject: liaison OIDC technique.
- **GLO-002** — Client OAuth: application approuvée avec méthode, redirects, environnement, public/confidentiel; resource server: API acceptant access token et vérifiant audience; scope: autorisation protocolaires, pas droit métier.
- **GLO-003** — Membership: appartenance à une app contrôlée par elle; Org: contexte métier propre à l'app; Entitlement global: permission d'utiliser un produit gérée par Auth; role métier: permission locale de l'app.
- **GLO-004** — Keycloak = credentials, login, facteurs, sessions IAM; control plane = Monarque UUID, registre clients, approbations globales, contrôle accès global; applications = autorisations métier.
- **GLO-005** — Subject pairwise peut varier entre client/secteur; e-mail/username/téléphone sont mutables et ne doivent pas identifier un compte dans les DB métiers.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
GLO-T01: modifier email ou username sans réécrire UUID; GLO-T02: sujet non lié ne crée pas de membership; GLO-T03: deux apps n'infèrent pas même identité du seul email.

## Point ouvert ou limite
Correspondance sujets pairwise à qualifier dans POC G2.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
