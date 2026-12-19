# Chapitre 08 — Fédération d'entreprise

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **FED-001** — Fédération OIDC prioritaire; SAML 2.0 prise en charge en V1 selon décisions adoptées, avec IdP synthétiques et preuves de flux nominaux et d'échecs.
- **FED-002** — Fournisseur réel entreprise n'est pas branché sans contrat/approbation partenaire; metadata, audiences, signatures, clés, expiry, DNS et domaines de confiance vérifiés.
- **FED-003** — Ne pas considérer `email_verified` d'une source fédérée digne de confiance sans politique de trust documentée; source non fiable exige confirmation externe.
- **FED-004** — Liaison/unlink identité IdP requiert utilisateur connecté, preuve forte et audit; aucun auto-link basé sur le seul e-mail.
- **FED-005** — Retrait de confiance IdP, expiration certificat SAML, rotation de clés, compte suspendu dans IdP et déprovisionnement doivent produire comportement explicite fail closed si preuve insuffisante.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
FED-T01: SAML signature fausse refusée; FED-T02: e-mail non vérifié provenant IdP non fiable n'active pas; FED-T03: rupture IdP documentée; FED-T04: unlink et re-link contrôlés.

## Point ouvert ou limite
Activations Entra/partenaires réels différées jusqu'à besoin validé.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
