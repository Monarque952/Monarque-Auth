# 18 — Priorité SIPER et périmètre initial de Monarque Auth

Date : 19 décembre 2026
Autorité : instruction explicite du propriétaire dans la conversation du 19/12/2026.
Statut : portée SIPER-first et cahier G1 approuvés explicitement par le propriétaire le 19/12/2026. Les paramètres non observables avant existence du client SIPER restent des décisions de conception en G2/G7. Aucun code applicatif n'est autorisé avant G5.

## Décision de priorité

Monarque Auth concentre sa première livraison sur les capacités nécessaires à l'intégration SIPER. La cible générale de V1 universelle et l'échéance du 31 janvier 2027 cessent d'être une urgence de livraison. Elles sont remplacées par un périmètre SIPER borné, à estimer après G2–G4.

L'ordre devient : cadrage et qualification G0–G5, développement Auth centré SIPER après G5, qualification technique G6 avec contrats et fixtures indépendants, intégration SIPER comme premier consommateur réel après G6, puis extension aux autres applications. Investment Circle vient après validation du parcours SIPER. Les critères de production, de sécurité et de confidentialité restent applicables.

## Périmètre Auth nécessaire au premier parcours SIPER

| ID | Exigence pour la livraison SIPER | Vérification attendue | Référence |
|---|---|---|---|
| SIPAUTH-001 | Keycloak fournit OIDC/OAuth standard. Les connexions humaines utilisent Authorization Code + PKCE S256 dès qu'un client interactif SIPER est disponible. | Échange complet, `state`/`nonce`, redirect exacte, PKCE et validation des claims. | 08, 09, 10, SIPER `docs/AUTHENTICATION.md` |
| SIPAUTH-002 | Des clients SIPER distincts par environnement et type de flux sont enregistrés : Authorization Code + PKCE pour l'humain et client_credentials pour le backend. Issuer, audience, redirects et scopes sont minimaux et approuvés. | Mauvais client/issuer/audience refusé; redirections exactes; flux client_credentials réservé aux clients confidentiels, sans redirect URI ni sujet humain. | 08, 09, annexe A, SIPER `docs/CONNECT-COMPATIBILITY.md` |
| SIPAUTH-003 | Le principal est relié par `(issuer, subject)` ; e-mail, username, téléphone et numéro d'employé ne servent jamais de clé d'interconnexion. | Changement d'e-mail sans changement de liaison ; doublon d'e-mail sans fusion ; résolution et révocation testées. | 08 ARCH-005/006, SIPER `docs/CONNECT-COMPATIBILITY.md` |
| SIPAUTH-004 | Les comptes humains locaux suivent la règle existante d'e-mail vérifié et une récupération anti-prise-de-compte. MFA résistante au phishing obligatoire pour l'administration centrale ; étape renforcée pour les opérations sensibles selon la politique approuvée. | Vérification, récupération, perte de facteur, refus d'action sensible sans authentification fraîche. | 08 SEC-101/102/103, chapitres 06–07 |
| SIPAUTH-005 | Auth gère l'identité globale et la suspension globale. SIPER reste propriétaire des employés, établissements, appartenances et permissions RH. | Une suspension locale SIPER n'affecte pas les autres apps ; un login valide seul n'autorise aucune lecture RH. | 08 GOV-101, docs 17 et contrat SIPER |
| SIPAUTH-006 | SIPER valide issuer, signature, audience, expiration et scopes ; son autorisation vérifie aussi organisation et établissement pour chaque ressource. | Tests de tenant croisé, établissement, contrat et données d'ayants droit refusés hors périmètre. | SIPER `docs/AUTHENTICATION.md`, OpenAPI |
| SIPAUTH-007 | Le flux service-à-service SIPER utilise OAuth `client_credentials`, explicitement demandé par le contrat de compatibilité SIPER. Chaque environnement et workload autorisé dispose d'un client confidentiel dédié, scope `siper:service` et audience `siper-api`; aucun sujet ou droit humain n'est émis. Pas d'assertion propriétaire. | Jeton client_credentials validé, audience et scope exacts; client public, token humain utilisé comme service et impersonation refusés; désactivation/rotation de credential prouvées. | 09, 11, 12; SIPER `docs/CONNECT-COMPATIBILITY.md` |
| SIPAUTH-008 | Le control plane reste utilisable sans console ; les opérations Auth du périmètre approuvé sont disponibles par API protégée et auditées. | Recettes API sans Next.js, vérifications 401/403, audit et idempotence. | 08 GOV-103, docs 15, chapitre 17 et annexe A |
| SIPAUTH-009 | Backups, restauration et fenêtre de révocation sont documentés et mesurés avant tout usage de données réelles. Aucune dérogation OPS-102 n'est implicite. | Restauration isolée ; délai de révocation observé ; décision de lancement distincte. | 08 OPS-102/103/104, docs 15–16, chapitre 22 |

## Hors périmètre de la livraison SIPER initiale

À reporter sauf besoin démontré et décision G1 : fédération SAML ou raccordement d'un IdP d'entreprise réel, social login, clients natifs iOS/Android et desktop, portail partenaire libre-service, intégration ou migration de Monarque Connect, intégration MIC, SCIM public et architecture multi-région. La conception doit éviter de bloquer ces évolutions, mais leur implémentation et leur qualification ne retardent pas le premier parcours SIPER.

Cette réduction ne retire pas les exigences de sécurité fondamentales, le Full API, la séparation des responsabilités, ni les gates. Elle ne transforme pas les fonctions reportées en fonctions livrées et ne permet pas de revendiquer leur support.

## Critères G6 centrés SIPER

G6 qualifie la livraison Auth pour le contrat SIPER avec données synthétiques : émission et validation OIDC, `iss/sub` et audience, Authorization Code + PKCE pour l'humain, `client_credentials` pour le backend, scopes et grants, inscription et vérification d'e-mail, récupération, MFA d'administration, suspension/révocation, isolation des organisations et établissements, absence d'auto-liaison par e-mail, tests API sans console et restauration. Les plateformes qui ne sont pas dans ce parcours ne sont pas déclarées supportées par cette livraison.

Après G6, SIPER peut devenir le premier consommateur réel seulement si les contrôles d'exploitation, de confidentialité et les autorisations applicables aux données RH sont acceptés. Le dossier SIPER décrit des données d'employés, contrats et ayants droit ; aucune donnée réelle de mineurs ou donnée RH ne doit être introduite par simple effet de la qualification technique.

## Décisions d'intégration restantes pour G2–G4 et G7

- Figer si SIPER reçoit directement un access token utilisateur, utilise un BFF, ou combine les deux ; choisir le flux selon le client réellement construit.
- Audience et scopes G1 sont fixés : `siper-api`; `siper:access` pour un utilisateur ayant un grant actif; `siper:service` pour le client `client_credentials`. G2 doit prouver les mappings et la révocation. Le mapping SIPER est `provider=iss` exact et `subject=sub` exact; le UUID Monarque n'est pas exposé par défaut.
- Le schéma SIPER actuel impose un employeeId à chaque ExternalIdentity. Avant G7, décider si chaque opérateur est aussi salarié ou si SIPER sépare principal/membership de la fiche Employee avec un lien facultatif.
- SIPER conserve ses propres données d'organisation/établissement; aucune base n'est partagée. Les appartenances et permissions sont recalculées par SIPER pour ses ressources.
- Réaliser les preuves G2, l'étude G3, l'audit G4 et la décision explicite G5 avant toute implémentation applicative Auth.
- Vérifier l'autorisation écrite prévue par la licence SIPER avant toute utilisation, modification, test, intégration ou déploiement de son logiciel.

## Licence Monarque Auth

Le dépôt applique `LICENSE`, la même licence source-available que SIPER, version 1.0. La lecture est autorisée ; l'usage, la copie, la modification, les tests du logiciel, l'intégration et le déploiement exigent une autorisation écrite du détenteur des droits. Cette licence ne constitue pas une certification, une autorisation de données réelles ni un feu vert G5.
