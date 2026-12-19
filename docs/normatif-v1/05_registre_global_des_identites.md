# Chapitre 05 — Registre global des identités

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **IDN-001** — Monarque UUIDv4 alloué une seule fois, jamais dérivé de l'e-mail ou du subject Keycloak, conservé dans PostgreSQL plane, contrainte UNIQUE, journal d'attribution immuable logique.
- **IDN-002** — Référence `external_identity(issuer,subject)` unique, états PENDING/ACTIVE/REVOKED, mapping vers UUID Monarque; toute reliaison nécessite preuve et workflow fort.
- **IDN-003** — Compte humain exige e-mail vérifié en V1; username unique suggéré et modifiable, display_name libre sous validation; téléphone optionnel, pas de date de naissance/genre/nationalité requis globalement.
- **IDN-004** — Suppression: désactivation puis processus de conservation/effacement selon obligations, jamais cascade silencieuse sur données d'apps; émettre événement idempotent et conserver preuve minimale.
- **IDN-005** — Protection doublons : égalité d'e-mail ne crée aucune fusion; collisions de username détectées et action guidée; normalisation e-mail et conservation de valeur d'origine sous politique auditable.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
IDN-T01: email/username changent, UUID reste fixe; IDN-T02: email identique sur autre IdP ne fusionne pas; IDN-T03: double création concurrente n'attribue pas deux UUID.

## Point ouvert ou limite
Attestation de preuve d'identité fédérée à valider dans chapitre 08.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
