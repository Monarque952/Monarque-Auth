# Chapitre 04 — Architecture logique et déploiement

## Convention de statut
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **ARC-001** — Déployable Auth IAM Keycloak indépendant avec services OIDC et Admin REST séparés; déployable `auth-control-api` NestJS API headless; workers/outbox opérationnels sans console.
- **ARC-002** — Console centrale Next.js facultative = client des API de contrôle, SSR/BFF confidentiel pour accès humain; aucune logique métier exclusive ni droit accordé parce que frontend présent.
- **ARC-003** — Deux bases PostgreSQL logiquement distinctes, utilisateurs et secrets séparés; sur KVM2 initial mono-hôte, avec plan de migration vers au moins deux hôtes distincts après mars.
- **ARC-004** — Environnement dev/staging/prod indépendant par realm/config et base, sans mélange données réelles/synthétiques. Déployer services isolés et limités sur KVM2 partagé, mesurer ressources et contention HappiGuest.
- **ARC-005** — Contrat Full API versionné, OpenAPI 3.1 ; tests par HTTP sans Next.js; health/live et ready sans exposer données sensibles; frontend inaccessible ne bloque pas gestion IAM via API.
- **ARC-006** — Éviter Kubernetes/Redis/microservices tant que tests ne le justifient; reverse proxy existant identifié avant modification; secrets hors repo.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
ARC-T01: arrêter Next.js et exécuter tous les scénarios via clients HTTP; ARC-T02: ne pas pouvoir redémarrer/supprimer HappiGuest depuis service Auth; ARC-T03: restore de DB séparées.

## Point ouvert ou limite
La dérogation mono-hôte OPS-102 est approuvée par décision propriétaire du 21/12/2026 ; ne pas qualifier le mono-hôte comme haute disponibilité ni promettre un SLA non mesuré.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
