# Chapitre 06 — Identifiants et authentificateurs

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **CRE-001** — Keycloak gère passwords, passkeys WebAuthn, TOTP si autorisé, facteurs et clés; control plane ne manipule jamais hash password ni clés privées ni secrets MFA en clair.
- **CRE-002** — Privilégier passkeys résistantes au phishing avec user verification; MFA forte imposée à l'administrateur central; comptes usagers MFA contextuelle suivant critères de risque.
- **CRE-003** — Changement/ajout de facteur requiert réauthentification fraîche, possession de nouveau facteur, notification sécurisée et audit; compte compromis ne peut pas désactiver MFA par simple e-mail.
- **CRE-004** — Politique password et Argon2id/algorithme effectif : appliquer paramètres supportés et validés de la version Keycloak choisie, ne pas présumer d'une configuration non testée.
- **CRE-005** — Codes de secours : générés avec forte entropie, montrés une fois, stockage haché et rotation/revocation ; usage journalisé. Aucune récupération exclusivement SMS en V1.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
CRE-T01: ajout de passkey sans reauth refusé; CRE-T02: tentative phishing MFA admin refusée selon politique; CRE-T03: perte unique passkey suit runbook de secours.

## Point ouvert ou limite
Compatibilité WebAuthn Android/Windows/Linux à éprouver G2.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
