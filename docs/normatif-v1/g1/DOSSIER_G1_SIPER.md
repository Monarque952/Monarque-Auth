# Dossier G1 — Livraison Monarque Auth centrée SIPER

**Révision :** 0.1, 19 décembre 2026
**Statut :** dossier G1 consolidé, soumis à approbation explicite du propriétaire. Le travail de rédaction est terminé pour cette révision ; G1 n'est pas marqué APPROVED avant cette décision.
**Périmètre :** première livraison Auth nécessaire au premier parcours SIPER.
**Interdiction maintenue :** aucun code applicatif avant G5.

## 1. Décisions de portée

La priorité SIPER-first et l'abandon de l'échéance du 31 janvier comme urgence sont actés par la décision 18. Les capacités de sécurité et de disponibilité retenues dans les décisions 08, 14 et 15 restent en vigueur. Cette livraison réduit les intégrations et plateformes à qualifier ; elle ne réduit pas les contrôles de compte, de jeton, d'administration, de récupération, d'audit ni de reprise.

| Sujet | Décision de cadrage pour SIPER | Statut |
|---|---|---|
| IAM | Keycloak autonome, non forké ; version candidate G2 : 26.8.3, à revérifier avant le POC et avant G5 | Choix Keycloak adopté ; version candidate à vérifier |
| Control plane | NestJS/TypeScript headless, API de contrôle protégée ; aucune dépendance à Next.js | Adopté |
| Données | PostgreSQL Keycloak et PostgreSQL control plane séparés ; aucun accès direct aux tables Keycloak | Adopté |
| Login humain | OIDC Authorization Code ; PKCE S256 obligatoire, `state`/`nonce` transactionnels, redirects exactes | Contrat proposé G1, vérification G2 |
| Client web | BFF confidentiel lorsque SIPER disposera d'un client web ; tokens conservés serveur et cookie de session sécurisé | Recommandation proposée G1 ; aucun client SIPER web n'est attesté dans le dépôt examiné |
| Client SIPER | Client OAuth par environnement ; audience `siper-api` ; subject pairwise stable dans le même secteur SIPER si le mapper le permet | Proposition à éprouver G2 et figer au contrat SIPER |
| M2M | Pas de client M2M SIPER dans la livraison initiale sans scénario opérationnel prouvé. L'adaptateur interne Auth→Keycloak reste un compte de service distinct et limité | Reporté côté SIPER ; contrôle interne requis |
| Autorisation RH | Auth ne publie aucun rôle RH. SIPER vérifie son organisation, établissement, appartenance et permission pour chaque ressource | Frontière adoptée |
| Accès au produit | Grant Auth limité à l'accès général à SIPER ; les permissions `hr:*` restent locales à SIPER et ne sont pas attribuées par Auth | Proposition à ratifier G1 |
| Onboarding | Comptes locaux provisionnés/invités via Auth, email vérifié ; l'accès SIPER est explicitement accordé ; liaison du sujet au dossier employé par SIPER selon une preuve d'invitation à usage unique | Flux proposé G1, détails UX à figer avec le contrat SIPER |
| Données | Aucune donnée RH réelle pendant G2/G6 ; données réelles seulement après les décisions opérationnelles, de confidentialité et juridiques | Adopté |
| Interfaces reportées | SAML, IdP entreprise réel, social login, clients natifs, bureau, portail partenaires, SCIM public, Monarque Connect et MIC | Reportés par décision 18 |

## 2. Modèle d'identité et responsabilités

1. Keycloak est source de vérité des credentials, facteurs, sessions et authentification. Le control plane possède un UUID Monarque durable, le registre des applications, grants globaux, décisions centrales et audit de gouvernance.
2. L'intégration d'un utilisateur applicatif s'appuie sur `(iss, sub)` exacts. Email, username, téléphone et numéro d'employé ne sont jamais des identifiants de liaison. L'égalité d'email ne fusionne jamais des comptes.
3. Le subject pairwise peut différer selon le secteur. Pour SIPER, le contrat doit conserver un seul secteur de confidentialité entre ses clients liés ; une modification de secteur entraîne un nouvel enregistrement de liaison explicite et non une correspondance par email.
4. Le UUID Monarque ne sera pas ajouté à tous les jetons par défaut. Il n'est émis à SIPER que si le contrat le justifie et après analyse du risque de corrélation inter-applications.
5. Une identité Auth n'est pas une fiche `Employee`. Les opérateurs RH et employés peuvent être des personnes distinctes ; SIPER décide si et comment un principal est relié à un dossier salarié.
6. Auth accorde au plus une capacité générale d'accès à l'application. SIPER garde les permissions `hr:employees:*`, `hr:contracts:*`, `hr:attendance:*`, `hr:leave:*`, `hr:dependents:*` et `hr:reports:*` dans son propre modèle, même si ces noms de scopes apparaissent dans sa documentation actuelle.

## 3. Flux de référence

### 3.1 Enregistrement et provisionnement

1. L'opérateur central authentifié avec MFA résistante au phishing crée ou approuve l'application SIPER et son client dans l'API de contrôle.
2. Les URI de redirection, environnements, audiences et scopes sont vérifiés ; aucun client ne peut s'auto-enregistrer.
3. L'opérateur ou un processus d'onboarding explicitement autorisé crée une identité Auth et une invitation. Le compte reste en attente jusqu'à preuve de possession de l'email ; aucun grant SIPER n'est déduit du seul fait que le compte existe.
4. Le grant général SIPER est actif seulement après décision explicite. L'employee record et le grant sont des objets indépendants.
5. Les opérations plane sont transactionnelles avec audit et outbox. La création/mise à jour Keycloak est un effet idempotent et réconciliable ; un échec d'effet reste `PROVISIONING`/`FAILED_RETRYABLE`, jamais `ACTIVE` mensonger.

### 3.2 Login et accès SIPER

1. Le client interactif SIPER initie Authorization Code + PKCE S256 et `state`/`nonce` aléatoires liés à la session.
2. Keycloak authentifie l'utilisateur et renvoie un code à l'URI exacte autorisée. Le client vérifie issuer, nonce et état avant d'accepter la session.
3. Le client échange le code avec son PKCE verifier ; pour un BFF, le secret et les jetons restent côté serveur.
4. SIPER valide la signature et les claims du **access token** (issuer exact, audience SIPER, expiration, not-before, type/algorithme admis et subject). Un ID Token n'est jamais un jeton d'accès API.
5. SIPER résout son principal local à partir du couple `(iss, sub)` et applique les décisions actuelles d'organisation, établissement, membership et permission à chaque requête.
6. Une association à un dossier employé exige une invitation SIPER non expirée, aléatoire, à usage unique, liée à l'enregistrement visé. L'email peut acheminer l'invitation mais ne remplace pas la preuve d'authentification et ne devient pas la clé persistante.

### 3.3 Suspension et révocation

- Une suspension globale est décidée par Auth et bloque les nouvelles authentifications/renouvellements ; elle ne supprime ni le dossier RH ni les appartenances locales.
- Une suspension d'accès SIPER est bornée à SIPER ; elle ne suspend pas le compte global.
- Une révocation d'appartenance RH est faite par SIPER et n'affecte pas les autres applications.
- Un JWT déjà émis peut rester accepté jusqu'à son expiration par un resource server hors ligne. La fenêtre résiduelle nominale est bornée par la durée du jeton (5 minutes par défaut adoptées), sous réserve d'une révocation plus fraîche pour les opérations sensibles.
- Si la vérification de statut frais nécessaire à une action sensible est indisponible, cette action échoue fermée. Le système ne prétend pas à une révocation instantanée.

### 3.4 Pannes et modes dégradés

| Incident | Réponse obligatoire |
|---|---|
| Discovery/JWKS inaccessible sans clé vérifiée en cache | Refuser le jeton ; ne pas accepter une signature inconnue |
| Mauvais `iss`, `aud`, `typ`, algorithme ou token expiré | Refus, réponse API générique et événement de sécurité sans token brut |
| SMTP indisponible | Garder l'invitation en attente, permettre un renvoi limité ; ne pas marquer email vérifié |
| PostgreSQL Auth indisponible | Pas de mutation ; pas de création/suspension partiellement annoncée |
| Keycloak Admin REST indisponible après transaction plane | Conserver l'état en attente, retries bornés et DLQ ; ne pas annoncer la réussite IAM |
| Plane indisponible mais token SIPER valide | SIPER peut poursuivre uniquement les actions non critiques si l'état local le permet et le token reste valide ; contrôles RH restent obligatoires |
| Perte de VPS ou d'un secret | Incident, préservation des preuves, restauration sur environnement isolé, validation d'issuer/clefs, décision explicite avant réouverture |

## 4. Contrat API et modèle de persistance

Les deux artefacts normatifs proposés pour approbation sont :

- [`contracts/control-plane-v1.openapi.yaml`](../contracts/control-plane-v1.openapi.yaml) — API headless de gestion, schemas, auth, erreurs, idempotence et opérations retenues.
- [`contracts/control-plane-v1.sql`](../contracts/control-plane-v1.sql) — schéma logique PostgreSQL du control plane, contraintes et états ; ce fichier n'est pas une migration exécutée.

Le plan OpenAPI n'inclut ni les endpoints OIDC de Keycloak, ni les endpoints métiers SIPER. Les URI Keycloak seront fixées après vérification DNS/G4 ; les chemins du realm ne sont pas supposés par le contrat plane. Aucun secret OAuth ou secret Keycloak n'est conservé dans le SQL en clair.

## 5. Droits centraux et application

| Acteur | Auth API | Keycloak/Admin | SIPER métiers |
|---|---|---|---|
| Visiteur | Aucun | Aucun | Aucun |
| Utilisateur Auth | Lecture/édition de ses données autorisées si exposées | Flux OIDC standard, ses sessions/facteurs via parcours IAM | Accès seulement si invitation/grant et permissions locales actifs |
| Administrateur central | Opérations scopeées et auditées ; step-up pour opérations critiques | Aucun accès direct depuis navigateur ; compte de service plane limité | Pas de privilège métier implicite |
| Client SIPER utilisateur | Aucun droit d'administration Auth | Pas d'Admin REST | Ressources couvertes par membership et permission SIPER uniquement |
| Client M2M SIPER | Aucun par défaut | Aucun par défaut | Aucun client_credentials tant qu'un besoin précis n'est pas accepté |
| Console Next.js | Même API et mêmes droits qu'un client approuvé | Jamais de secret Admin REST | Aucun accès direct aux DB |

Le compte central normal est unique selon la décision 14. Il doit disposer d'une récupération hors bande testable. Le modèle ne simule pas une séparation de devoirs à deux personnes que l'organisation ne possède pas.

## 6. Exigences SIPER-first, statut et critères de preuve

| ID | Statut proposé en G1 | Justification/source | Critère de preuve | Chapitre |
|---|---|---|---|---|
| SIPAUTH-001 | Adopté par la priorité ; paramètres de client à approuver | Documents 17–18 ; SIPER `docs/AUTHENTICATION.md` ; RFC 9700 | Authorization Code, PKCE S256, state/nonce et redirect exacts testés ; refus de PKCE absent | 09–10 |
| SIPAUTH-002 | PROPOSÉ | OIDC standard, séparation d'environnements et client approuvé | Mauvais issuer/audience/client rejeté ; secrets absents du client public | 09, 11, 13 |
| SIPAUTH-003 | Adopté | ARCH-005/006 ; SIPER `docs/CONNECT-COMPATIBILITY.md` | Changement d'email sans changement de liaison ; sujets pairwise mappés par issuer exact | 05, 11, 14 |
| SIPAUTH-004 | Adopté par SEC-101/102/103 | Compte humain vérifié, recovery anti-takeover, MFA admin | Vérification email, replay de lien refusé, perte de facteur et step-up administrateur prouvés | 06–07, 16 |
| SIPAUTH-005 | Adopté | GOV-101 ; décision 17 | Suspension globale, app et membership locale produisent des effets distincts | 12, 14–15 |
| SIPAUTH-006 | Adopté côté frontière ; mapping détaillé à approuver SIPER | SIPER `docs/AUTHENTICATION.md` et OpenAPI | Jeton valide sans membership refusé ; cross-org/establishment et donnée sensible refusés | 14–15, 19 |
| SIPAUTH-007 | PROPOSÉ/reporté si aucun cas réel | PROTO-104 ; aucun worker SIPER M2M démontré dans le dépôt étudié | Si retenu : audience et client dédiés, impossible d'usurper un sujet humain | 09, 11 |
| SIPAUTH-008 | Adopté | décision Full API, docs 15 et 18 | Workflows Auth retenus exécutables par HTTP sans Next.js ; 401/403 conformes | 16–17, annexe A |
| SIPAUTH-009 | Adopté comme gate de production | OPS-102/103/104 | Restore isolé mesuré et fenêtre de révocation écrite ; aucune dérogation implicite | 22, annexe C |

La matrice d'exécution complète — identifiants, acteurs, cas positifs/négatifs, résultats et gate — se trouve dans [`MATRICE_G1_PREUVES.md`](MATRICE_G1_PREUVES.md). Tous les scénarios ont le statut `PLANNED`; aucun ne constitue une preuve exécutée.

## 7. Menaces de priorité et contrôles

| ID | Menace | Contrôle en conception | Preuve G6/G7 |
|---|---|---|---|
| TH-SIP-01 | Vol/rejeu du token utilisateur | PKCE à l'autorisation, access token court, BFF, contrôle `iss/aud/exp/nbf`, aucune journalisation du token | Replay, mauvais aud/iss et session expirée refusés |
| TH-SIP-02 | Auto-liaison par email et prise de compte | Lien fondé sur `(iss,sub)`, email n'est pas clé ; invitation liée à un salarié à usage unique | Même email ne lie pas un autre subject ; replay invitation refusé |
| TH-SIP-03 | Exposition cross-organization/establishment | Auth ne porte aucune permission RH ; SIPER filtre/autorise chaque lecture/écriture localement | Matrice positive/négative BOLA et tenant croisé |
| TH-SIP-04 | Jeton SIPER utilisé contre une autre API | Audience dédiée, vérification issuer/audience/algorithm, aucune confusion ID/access token | Rejeu token contre plane/une autre API refusé |
| TH-SIP-05 | Prise de compte par récupération | Email vérifié, liens uniques courts, MFA non réinitialisable par email seul, procédures de recovery et audit | Replay/énumération/récupération MFA abusifs refusés |
| TH-SIP-06 | Compromission plane ou compte admin | API réseau privé, MFA phishing-resistant, step-up, service account Keycloak limité, secrets hors SQL | Vérifier ports, droits effectifs et procédure break-glass |
| TH-SIP-07 | Panne/compromission d'un seul VPS partagé | G6 synthétique isolé ; production réelle bloque OPS-102 sauf dérogation écrite ; backups hors hôte et restore testé | Coupure et restauration sur environnement isolé |
| TH-SIP-08 | Fuite PII employés/ayants droit dans tokens ou logs | Claims minimaux, aucun contenu RH dans Auth, redaction ; SIPER choisit champs explicitement | Inspection d'échantillons de tokens/logs et tests d'accès refusé |

## 8. Sources gelées pour cette révision

- IETF, [RFC 9700 — OAuth 2.0 Security Best Current Practice](https://www.rfc-editor.org/rfc/rfc9700.html).
- IETF, [RFC 8414 — OAuth Authorization Server Metadata](https://www.rfc-editor.org/rfc/rfc8414.html).
- IETF, [RFC 9068 — JWT Profile for OAuth 2.0 Access Tokens](https://www.rfc-editor.org/rfc/rfc9068.html).
- IETF, [RFC 8725 — JSON Web Token Best Current Practices](https://www.rfc-editor.org/rfc/rfc8725.html).
- IETF, [RFC 7009 — OAuth Token Revocation](https://www.rfc-editor.org/rfc/rfc7009.html).
- IETF, [RFC 10017 — OAuth 2.0 for Browser-Based Applications](https://www.rfc-editor.org/rfc/rfc10017.html).
- OAS, [OpenAPI Specification 3.1.1](https://spec.openapis.org/oas/v3.1.1.html).
- Keycloak, [production configuration](https://www.keycloak.org/server/configuration-production), [release 26.8.3 (15/12/2026)](https://www.keycloak.org/2026/12/keycloak-2683-released) et [release notes 26.8.3](https://www.keycloak.org/docs/26.8.3/release_notes/).
- SIPER, source de contexte consultée : [README](https://github.com/jupi-z/siper-workforce-service/blob/main/README.md), [authentication boundary](https://github.com/jupi-z/siper-workforce-service/blob/main/docs/AUTHENTICATION.md), [Auth compatibility](https://github.com/jupi-z/siper-workforce-service/blob/main/docs/CONNECT-COMPATIBILITY.md), [OpenAPI](https://github.com/jupi-z/siper-workforce-service/blob/main/openapi/openapi.yaml), [Prisma schema](https://github.com/jupi-z/siper-workforce-service/blob/main/prisma/schema.prisma). Révision observée : `c587e6c4b114e923f5c5acdc48c572d66417d0f7`.

**Version IAM de travail :** 26.8.3 est la dernière version stable observée à la date de ce dossier ; le POC G2 doit confirmer la version encore corrigée au moment de son exécution. Keycloak 27 n'est pas retenu sur une nightly.

## 9. Limites et portes suivantes

- Le DNS, TLS, reverse proxy, délivrabilité SMTP, ressources libres VPS, backup et restauration ne sont pas mesurés par G1.
- Le POC G2 doit éprouver pairwise/sector identifier, lookup d'identité via Admin REST sans schéma interne, WebAuthn sur matériel représentatif, lifetimes, logout, refresh, rotation JWKS, upgrade/rollback et federation only if retained in scope.
- G3 est une étude de compatibilité Monarque Connect sans modification de ce dépôt.
- G4 détermine sécurité, coût, juridictions, conservation, runbooks et écart OPS-102. Le périmètre réduit n'est pas une dérogation.
- G5 exige encore une approbation explicite après revue de G0–G4 ; la présente révision G1 ne constitue pas cette autorisation.
