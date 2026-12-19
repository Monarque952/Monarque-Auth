# Chapitre 03 — Contexte et frontières de confiance

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **CTX-001** — Acteurs: internaute non authentifié, utilisateur, administrateur central unique, admin délégué d'app, opérateur VPS, client M2M, fournisseur IdP fédéré, partenaire approuvé, attaquant réseau/compte.
- **CTX-002** — Zones: internet public (endpoints protocolaires login/discovery), réseau d'administration privé/VPN, Keycloak, control plane NestJS API, PostgreSQL IAM, PostgreSQL control plane, SMTP Hostinger, applications clientes et journaux.
- **CTX-003** — Flux: navigateur → Auth OIDC; service métier → JWKS/discovery et tokens; control plane → API Keycloak avec credentials service minimaux; événements IdP → adaptateur → outbox; email → SMTP; admin → API protégée.
- **CTX-004** — Ne jamais exposer ports PostgreSQL, console IAM ou Admin REST publiquement; séparer routage public auth.monarquegrp.com et contrôle admin privé, même en mono-hôte.
- **CTX-005** — Aucun frontend propriétaire n'a accès direct aux DB ou secrets. La frontière Keycloak/plane n'autorise pas mutation du schéma interne IdP.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
CTX-T01: route API contrôle accessible seulement selon règle VPN et MFA; CTX-T02: DB inaccessible depuis internet; CTX-T03: un client en mauvais tenant ne voit aucune autre app.

## Point ouvert ou limite
Hostinger KVM2 partagé : inventorier avant installation, aucun accès VPS exécuté.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
