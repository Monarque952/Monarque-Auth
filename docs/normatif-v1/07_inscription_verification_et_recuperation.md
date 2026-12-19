# Chapitre 07 — Inscription, vérification et récupération

## Convention de statut
- **NORMATIF — PROJET À APPROUVER EN G1**, rédigé le 31 octobre 2026. Les règles issues de décisions existantes sont **ADOPTÉES** ; les détails non expressément validés restent **PROPOSÉS** jusqu'à approbation du cahier. Aucun test, déploiement, conformité ni gate n'est présumé réussi.
- **Stack conservée** : Keycloak IAM + NestJS/TypeScript control plane API autonome + deux PostgreSQL distincts ; Next.js console optionnelle. Full API sans dépendance à la console, pas de code avant G5.
- **Ressources** : Hostinger KVM2 Debian partagé au départ, budget marginal <100 USD/mois, aucune nouvelle machine payée avant mars 2027, ancienne cible du 31/01/2027, remplacée comme urgence par le périmètre SIPER-first; échéance non définie; OPS-102 non satisfaite par mono-hôte. Gestion des obligations de données par registre distinct.

## Exigences spécifiques (ID stables)
- **REG-001** — Inscription humaine depuis une application enregistrée avec politique PUBLIC/INVITATION/APPROVAL. Account global créé mais accès app refusé jusqu'à autorisation locale/globale explicite.
- **REG-002** — Vérification email via message neutre, lien CSPRNG court à usage unique; anti-énumération, throttling et délai; email_verified uniquement après preuve Keycloak.
- **REG-003** — Username proposé automatiquement modifiable; pas d'identifiant stable dérivé du nom. Ne pas collecter téléphone obligatoire.
- **REG-004** — Mot de passe perdu: récupération e-mail vérifié avec jeton expirant unique; facteur MFA perdu: codes de secours ou récupération manuelle renforcée, jamais simple e-mail suffisant.
- **REG-005** — Administrateur central seul en service normal : récupération d'urgence hors-bande (auth de secours chiffrée hors ligne et accès SSH contrôlé), justification, accès limité dans le temps, revocation et notification, test de restauration.
- **REG-006** — Abus : verrou temporaire progressif, anti-bot proportionné, pas de discrimination arbitraire par pays, identité, langue.

## Flux, frontières et comportements d'échec
Les opérations humaines passent par les politiques d'authentification Keycloak et les habilitations du control plane ; les accès métier sont vérifiés par l'application consommatrice. Toute requête non autorisée échoue sans révéler d'autres comptes, applications ou secrets. La console facultative ne doit pas être un chemin d'exécution exclusif. Une erreur réseau vers Keycloak, le SMTP ou PostgreSQL doit être tracée sans fuite de jetons et sans contournement de permissions.

## Recette / preuves à produire (non exécutées)
REG-T01: signup public app A ≠ droit app B; REG-T02: replay lien email rejeté; REG-T03: perte totale admin récupérable sans créer admin public permanent.

## Point ouvert ou limite
Procédure secours concrète à répéter sur environnement de test et approuver G4.

## Traçabilité
Décisions : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Pour sécurité OAuth : https://www.rfc-editor.org/rfc/rfc9700.html ; pour opérations Keycloak : https://www.keycloak.org/server/configuration-production.
