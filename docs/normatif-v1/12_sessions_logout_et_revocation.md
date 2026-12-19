# Chapitre 12 — Sessions, logout et révocation

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **SES-001** — Session SSO standard cible 30 min inactivité et 12 h absolu; admin 15 min/8 h; reauth actions sensibles <5min, à confirmer tests Keycloak.
- **SES-002** — Web BFF conserve tokens côté serveur, cookie HttpOnly/Secure/SameSite et CSRF; mobile utilise stockage système et browser système, refresh limité et rotation selon preuve effective.
- **SES-003** — Logout d'app = session locale seulement; logout global = sessions centrales et backchannel pris en charge, événements de révocation, clients idempotents; fenêtre résiduelle token court connue.
- **SES-004** — Statuts séparés : compte global suspendu, app access suspendu, membership local suspendu. Aucun client ne déduit droits métier du seul login.
- **SES-005** — Panne IdP : nouvelles connexions impossibles; APIs de ressources peuvent traiter tokens valides en TTL borné si status/grants locaux autorisent; opérations sensibles échouent fermées.
- **SES-006** — Déconnexion/revocation multiples appareils, vol de refresh token, replay et sessions perdues doivent être mesurés et audités.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
SES-T01: logout local n'efface pas session autre app; SES-T02: global logout test délai résiduel; SES-T03: 2 refresh concurrent et replay; SES-T04: panne IdP fail-closed opérations critiques.

## Point ouvert ou limite
Aucune garantie « instantanée » sur JWT autonome, fenêtre testée et documentée.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
