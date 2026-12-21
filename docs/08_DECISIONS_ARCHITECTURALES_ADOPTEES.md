# 08 — Décisions architecturales adoptées par délégation

**Décision du propriétaire : 18 octobre 2026. Version du cadrage : 0.4.**
**Statut : [VALIDÉ — CHOIX D'ARCHITECTURE].** Le propriétaire a explicitement retenu Keycloak et délégué les arbitrages complémentaires. **Une décision d'architecture n'est pas une preuve de conformité, de capacité, de sécurité ou de disponibilité.**
**Précédence :** en cas de contradiction, ce document prévaut sur les propositions et décisions [OUVERT] des documents 01–07 ; **excepté la règle chronologique du premier pilote G7, amendée par `docs/11_AMENDEMENT_G7_PILOTE_MIC.md` (31/10/2026)**. Toutes les autres décisions v0.4 restent applicables.

**Amendements postérieurs :** `docs/17_PRIORITE_SIPER_PREMIER_CONSOMMATEUR.md` puis `docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md` remplacent la priorité MIC comme premier consommateur et bornent la première livraison aux besoins SIPER. Les exigences d'architecture et de sécurité du présent document restent applicables ; G0–G5 ne sont pas levés.

## A. Architecture et propriété des données

| ADR | Décision adoptée | Raison / condition de preuve |
|---|---|---|
| ARCH-001 | **Keycloak est le moteur IAM définitivement retenu**, auto-hébergé, sans fork ; plugins custom uniquement sur ADR motivée. | OIDC, SAML, passkeys, SSO ; diminuer le code de sécurité maison. Admission à la production conditionnée aux essais de conformité, sécurité et exploitation. |
| ARCH-002 | **Un control plane Monarque propriétaire** en TypeScript / NestJS, architecture **monolithe modulaire** à frontières de domaine strictes. | Maîtriser gouvernance et contrats tout en limitant le coût d'exploitation initial et la complexité de microservices. |
| ARCH-003 | **Une base PostgreSQL dédiée à Keycloak et une base PostgreSQL distincte au control plane** ; pas de jointure inter-bases comme contrat, ni de mutation directe du schéma interne Keycloak. | Évolution des schémas et remplacement éventuel du moteur, sans corruption de l'IdP. |
| ARCH-004 | Pour les comptes locaux, Keycloak est source de vérité pour **credentials, facteurs, login et sessions IdP**. Le control plane est source de vérité pour **identifiant global Monarque, registre d'applications, approbations, accès globaux, décisions de gouvernance**. Les apps sont sources de vérité pour **organisations, profils, memberships et permissions métier**. | Une responsabilité, une autorité ; éviter les doubles écritures contradictoires. |
| ARCH-005 | Une **identité Monarque immuable UUIDv4** est attribuée et conservée dans le registre propriétaire. La correspondance à Keycloak est stockée comme `(issuer, subject)` ; email, username, téléphone et sujet du moteur ne sont pas des clés métier éternelles. | Rotation/modification d'attributs, audit des liaisons et réduction du couplage IdP. Ne PAS promettre qu'un changement de moteur conserve automatiquement un `sub` OIDC. |
| ARCH-006 | Les partenaires reçoivent par défaut un **sujet OIDC pairwise** propre au secteur ; pour les clients internes, stratégie publique/pairwise approuvée par catégorie et documentée. Toute API cliente résout `(iss, sub)` vers son principal applicatif. | Limiter la corrélation des identités et respecter l'isolement des partenaires. Valider le mapper et la stabilité du `sub` par tests Keycloak. |
| ARCH-007 | **Un realm de production initial** pour les identités communes et ses clients explicitement isolés ; realms et bases distincts pour développement/préproduction/production. Pas de realm par organisation métier. Realm supplémentaire seulement par ADR pour frontière réglementaire ou de confiance substantiellement différente. | Cohérence SSO et opérabilité ; un realm n'est pas le modèle multi-tenant métier. |

## B. Standards et profils d'intégration

| ADR | Décision adoptée | Raison / condition de preuve |
|---|---|---|
| PROTO-101 | **OIDC / OAuth 2.0 avec Authorization Code + PKCE S256** ; vérification issuer, audience, signature, expiration, nonce/state selon les clients. Interdits pour toute nouvelle intégration : Implicit et Resource Owner Password grant. | RFC 9700 ; pas de protocole propriétaire d'authentification. |
| PROTO-102 | **Next.js et autres applications Web à backend** : client confidentiel + Backend-for-Frontend ; tokens côté serveur et cookie de session Secure, HttpOnly, SameSite, protections CSRF. SPA pure uniquement via dérogation de sécurité documentée. | Réduire l'exposition des jetons au JavaScript navigateur (RFC 10017). |
| PROTO-103 | **Android, iOS, Windows/macOS/Linux natifs** : clients OAuth publics, navigateur système, PKCE et redirect URI vérifiée ; pas de secret OAuth dans les APK/exécutables ; stockage de session sécurisé propre à chaque OS. | Sécurité des applications natives (RFC 8252). |
| PROTO-104 | **Machine-à-machine** : clients confidentiels distincts avec `client_credentials`, permissions/audiences ciblées, rotation des clés et authentification forte du client ; pas d'usurpation d'un sujet humain. | Limiter le privilège et isoler les robots des comptes utilisateurs. |
| PROTO-105 | **Clients OAuth et clés séparés par application + environnement + catégorie de plateforme**. Enregistrement des partenaires avec **approbation humaine centrale**, preuve de contrôle des domaines/redirections, consentement et revue des scopes. Pas d'enregistrement anonyme de clients en V1. | Conserver le contrôle du périmètre partenaires, éviter l'escalade par configuration. |
| PROTO-106 | Contrats publics OpenAPI versionnés ; changement incompatible via version majeure et fenêtre annoncée de **12 mois de compatibilité cible**, sauf correction de vulnérabilité. Bibliothèques d'intégration facultatives, jamais prérequis propriétaire. | Préserver les applications existantes et les clients tiers. |

## C. Comptes, authentification et gouvernance

| ADR | Décision adoptée | Raison / condition de preuve |
|---|---|---|
| SEC-101 | Compte humain local V1 : **username + email vérifié obligatoire**, mot de passe autorisé, passkey prise en charge. Téléphone optionnel, sans connexion ni récupération exclusivement SMS en V1. Email fédéré non considéré vérifié sans politique de confiance prouvée. | Respecter les besoins d'inscription et ne pas inventer de canal de vérification. |
| SEC-102 | **MFA basée sur le risque** ; passkey/WebAuthn privilégiée, MFA phishing-resistant imposée aux administrateurs ; TOTP ou codes de secours uniquement selon parcours approuvé. Réauthentification récente pour modification d'email, facteur, droits ou fédération. | Protéger les accès privilégiés et les changements sensibles. |
| SEC-103 | Réinitialisation du mot de passe par lien email vérifié, jeton court, unique et anti-énumération. **La perte d'un MFA ne peut pas être contournée par un simple email** ; utiliser les codes de récupération ou procédure manuelle renforcée, avec audit et délai de sécurité. | Empêcher la prise de compte par la procédure de secours. |
| SEC-104 | Plusieurs méthodes d'identification peuvent être liées au compte uniquement après authentification récente, validation de possession et notification. Aucune fusion automatique sur égalité d'email. Fédération d'entreprise via **OIDC prioritaire, SAML 2.0 si besoin** ; déprovisionnement et changement de confiance testés. | Empêcher l'account takeover et les fusions accidentelles. |
| GOV-101 | Trois statuts distincts : **suspension du compte global** (IdP), **suspension de l'accès à une application** (control plane) et **suspension de la membership locale** (app). Chaque suspension a une portée et un audit propres. | Éviter qu'une sanction métier désactive abusivement toutes les applications, et inversement. |
| GOV-102 | **Administration centrale** avec accès réseau privé/VPN, MFA renforcée, rôles séparés ; **administration déléguée** via API et console Monarque, bornée aux applications et opérations autorisées. Pas de rôle `realm-admin` délégué aux administrateurs d'apps. | Éviter l'élévation de privilèges sur toutes les identités ; réduire l'exposition de la console Keycloak. |
| GOV-103 | Console Next.js + backend sécurisé : gestion comptes, facteurs/sessions par politique, applications, partenaires, accès globaux, fédérations, audit, incidents, délégations et approbations. Les autorisations métiers restent dans les consoles d'app. | Une console V1 complète sur son périmètre, sans transformer Monarque Auth en ERP central. |
| GOV-104 | Les événements de gouvernance du control plane utilisent une **outbox transactionnelle**, livraison au moins une fois + consommateurs idempotents et réconciliation. Les événements Keycloak traversent une **frontière transactionnelle séparée** : aucun « exactly once » inter-DB supposé. | Rétablir la cohérence après panne sans prétendre disposer d'une transaction répartie inexistante. |

## D. Sessions, confidentialité et sécurité des APIs

- **Jetons d'accès V1 : 5 minutes par défaut** pour les flux humains ; toute exception par client et API devra être justifiée. Tokens limités à un public cible, signature et JWKS publiés avec rotation de clés documentée. Les APIs métier revalident systématiquement membership, tenant et accès effectif pour les opérations critiques.
- **Session SSO utilisateur standard : 30 minutes d'inactivité, 12 heures maximum** par défaut. Administration : 15 minutes d'inactivité et 8 heures maximum ; action sensible : réauthentification datant de moins de 5 minutes. Ces valeurs sont des **politiques de conception**, sujettes aux tests UX/sécurité, pas des comportements par défaut supposés de Keycloak.
- **Refresh tokens** côté serveur Web ; rotation et réutilisation détectée selon les capacités vérifiées. Applications natives : durée maximum cible de 30 jours sous stockage sécurisé et politique de révocation ; possibilité de politiques plus courtes par application. Pas de refresh token en localStorage pour les Web BFF.
- **Logout local ≠ logout global**. Le logout global révoque les sessions renouvelables et déclenche les canaux de déconnexion compatibles. Une API qui vérifie uniquement un JWT autonome peut accepter celui-ci jusqu'à expiration (5 min cible) ; les opérations sensibles imposent une vérification de statut plus fraîche et échouent fermées si cette vérification est indisponible.
- **Audit et logs** : aucun secret ou jeton brut, masquage des PII, séparation audits/observabilité, accès par moindre privilège, stockage hors serveur pour événements critiques, intégrité et horodatage. Politique opérationnelle interne cible : logs techniques 30 jours, audits de sécurité 365 jours **à adapter impérativement au cadre légal avant données réelles**.
- Sécurité par défaut : HTTPS end-to-end, validation stricte des redirect URIs, CSP, CSRF, anti-énumération, anti-bruteforce, monitoring, durcissement d'hôte, scan de dépendances et provenance des images. Aucun compte d'urgence sans contrôle exceptionnel, rotation et traçabilité.

## E. Infrastructure, montée en charge et opération

| ADR | Décision adoptée | Raison / condition de preuve |
|---|---|---|
| OPS-101 | VPS/serveurs dédiés sous contrôle opérationnel. Conteneurs épinglés par digest, IaC/Ansible, secrets hors Git, environnements isolés. **Pas de Kubernetes obligatoire pour V1**. | Reproductibilité sans complexité prématurée. |
| OPS-102 | Préproduction et qualification avec comptes synthétiques sur infrastructure isolée et éventuellement non redondée. **Pour toute ouverture de production à des identités réelles multi-apps : au moins deux nœuds Keycloak sur hôtes indépendants, reverse proxy/LB non monopoint et PostgreSQL protégé par réplication/failover réellement testé.** | Éviter un point de panne unique pour toute l'identité du groupe. |
| OPS-103 | Cible de service **99,9 % de disponibilité mensuelle**, **RPO ≤ 15 minutes**, **RTO ≤ 60 minutes** pour production, à prouver par simulations réalistes avant engagement externe. Si budget, réseau ou infrastructure ne permettent pas ces résultats, **pas de SLA annoncé**, arbitrage explicite ou limitation du lancement. | Objectifs mesurables, plutôt que promesse de « 100 % fiable ». |
| OPS-104 | Sauvegardes chiffrées hors infrastructure primaire, archivage WAL/PITR si supporté par la topologie, restauration testée avant données réelles et périodiquement ensuite ; capacités observées et non supposées. | La réplication ne remplace ni la sauvegarde ni la reprise après suppression/corruption. |
| OPS-105 | Départ **single-region, multi-hôtes, faible latence interne**, montée horizontale Keycloak/control plane, capacité décidée par benchmarks de login/refresh, monitoring p95/p99, saturation DB/cache et essais de panne. Multi-région actif-actif et features preview reportés. | Optimiser fiabilité et maintenabilité ; un cluster ne garantit pas des performances infinies. |
| OPS-106 | Mise à niveau **épinglée et progressive**, images signées/vérifiées, matrices de compatibilité, essais de migration, rollback documenté ; configuration Keycloak minimisant les extensions internes. | Réduire le risque de rupture et de vulnérabilité lors des upgrades. |

**Version de référence historique vérifiée au 18 octobre 2026 :** Keycloak **26.8.1** (correctifs de sécurité du 13 octobre 2026). À la révision SIPER-first du 19/12/2026, le dossier G1 retient 26.8.3 comme version candidate à revalider en G2 puis avant G5; aucune version candidate n'est une preuve de déploiement ni une garantie que ce sera la version à installer ultérieurement.

**Domaines, datacenter/région effective, budget, fournisseurs SMTP, conventions de stockage, volumes d'utilisateurs et capacité cible** : paramètres d'exécution dépendant d'informations réelles encore inconnues. Le cadre de décision est fixé, **aucune adresse DNS, contrat ou coût n'est inventé**. Pour les données personnelles transfrontalières et les mineurs, revue de conformité et validation de juridiction obligatoires avant traitement réel.

## F. Délimitation V1 et intégration des produits

**Portée actuelle :** lire cette section avec les amendements SIPER-first des documents 17–18. Les catégories génériques décrites ici ne sont pas toutes des critères de la première livraison SIPER.

1. **Inclus V1** : OIDC/OAuth et SSO, comptes/email, password/passkeys, MFA/step-up, authentification fédérée entreprise (OIDC et SAML avec scénarios de référence), registre des applications, administration, audit, récupération/suspension/sessions, API de gestion, clients de référence Web, Android, desktop et M2M ; iOS : validation E2E sur appareil ou environnement de test représentatif obligatoire avant de revendiquer la plateforme comme supportée par la V1 ; à défaut, couverture non vérifiée explicitement signalée et livraison de cette catégorie reportée.
2. **Reportés V1+** : SMS OTP, connexion sociale Google/Apple, annuaire d'organisations métier central, migration massive de projets existants, enrichissements d'agent IA, multi-région actif-actif, portail partenaire libre-service, SCIM exposé publiquement sans justification.
3. **Greenfield obligatoire** : les nouvelles applications intègrent Monarque Auth et conservent leurs propres profils/organisations métier. THYSLO : parents/adultes dans Auth, enfants et consentements dans THYSLO ; aucun contrôle d'âge réputé prouvé par un token.
4. **Monarque Connect** : étude de compatibilité des JWT/identifiants/sessions/tenancy ; pas de migration sans ADR distincte et tests de non-régression.
5. **Premier pilote réel (nouvelle décision 31/10/2026)** : MonarQue Investment Circle après G6 ; dépôt MIC créé avant Auth V1 admis par amendement exprès, qualification technique interne indépendante obligatoire.

## G. Sécurité de la décision et sources

- **État des choix** : les décisions ci-dessus sont adoptées par délégation, mais ne confèrent **aucun feu vert à coder**. Le cahier normatif 00–27 doit encore être rédigé intégralement, revu et approuvé comme prévu dans AGENTS.md.
- **Critères de qualification** : voir `09_CRITERES_DE_QUALIFICATION_V1.md`; chaque exigence devra être liée à une preuve vérifiable.
- **Sources officielles consultées** : Keycloak [publication 26.8.1](https://www.keycloak.org/2026/10/keycloak-2681-released), [production](https://www.keycloak.org/server/configuration-production), [clustering](https://www.keycloak.org/server/caching), [reverse proxy](https://www.keycloak.org/server/reverseproxy), [configurations supportées](https://www.keycloak.org/server/supported-configurations) et [scaling](https://www.keycloak.org/high-availability/single-cluster/concepts-memory-and-cpu-sizing) ; IETF [RFC 9700](https://www.rfc-editor.org/info/rfc9700), [RFC 8252](https://www.rfc-editor.org/info/rfc8252), [RFC 10017](https://www.rfc-editor.org/info/rfc10017) ; [Keycloak pairwise subject mapper](https://www.keycloak.org/docs-api/latest/javadocs/org/keycloak/protocol/oidc/mappers/SHA256PairwiseSubMapper.html).

## H. Amendement inter-projets approuvé — 31 octobre 2026

**Source de décision : approbation explicite du propriétaire dans le projet MonarQue Investment Circle.**

1. `docs/10_INTEGRATION_MONARQUE_INVESTMENT_CIRCLE.md` fixe le contrat OIDC/API First de MIC : Axum headless et Leptos BFF Rust indépendant, sans fournisseur de mots de passe MIC.
2. `docs/11_AMENDEMENT_G7_PILOTE_MIC.md` avait désigné MIC comme **premier pilote réel G7**, après qualification G6. Cette priorité a été remplacée par les décisions 17–18, qui désignent SIPER. L'amendement chronologique reste valable pour l'intégration MIC ultérieure ; le dépôt MIC existant ne constitue ni pilote réalisé ni test G6.
3. **Reste inchangé** : moteur Keycloak sans fork, control plane NestJS/TypeScript, PostgreSQL séparés, sujets et identité globale, protocoles PKCE, politique de sécurité, service multi-app, politique OPS-102/103, cahier complet et G0–G5 avant code Auth.
4. **Limite de responsabilité** : Monarque Auth gère identité/SSO, MIC gère rôles métier OWNER/DG/MEMBER, invitations, documents et autorisations; aucun `realm-admin` accordé à OWNER MIC.
5. Les valeurs de versions moteur, capacités et certificats de sécurité sont à vérifier au moment de l'implémentation; aucune caractéristique prévue n'est « qualifiée » sans preuve.

## I. Arbitrages du propriétaire — 31 octobre 2026 (complément v0.4)

- **Full API obligatoire :** le control plane NestJS doit fonctionner et être administrable sans frontend. Keycloak constitue le moteur IAM distinct ; la console Next.js est un client optionnel des API et non une dépendance fonctionnelle. Toutes les fonctions V1 du control plane sont accessibles via API sécurisée. Le login humain OIDC peut néanmoins utiliser la page IAM standard.
- **Comptes initiaux :** population inconnue; aucun dimensionnement chiffré sans benchmark. Déploiement progressif interne → partenaires autorisés.
- **Inscription/UX :** inscription déclenchée depuis app approuvée, vérification email, contexte client visible, identité MonarQue Group en FR/EN ; username suggéré puis modifiable, données minimales.
- **Administration :** propriétaire seul administrateur central normal; récupération forte hors-bande, sans bypass MFA par email seul.
- **Infrastructure :** VPS Hostinger KVM2 Debian partagé avec sites du groupe et HappiGuest, aucun nouveau serveur payé avant mars 2027, budget marginal <100 USD/mois; domaine `auth.monarquegrp.com`, SMTP Hostinger Mail. L'état du VPS, DNS et délivrabilité sont à mesurer.
- **Risque de disponibilité :** OPS-102 reste normative et non satisfaite sur mono-hôte. La décision propriétaire du 21/12/2026 ([dérogation documentée](19_DECISION_DEPLOIEMENT_MONOHOTE_ET_OPS102.md)) accepte ce risque et autorise le mono-hôte sans SLA implicite; objectifs OPS-103 non mesurés.
- **Fédération :** reportée pour le premier parcours SIPER; tests de référence seulement après décision de portée.
- **Support vérifié :** Android et Windows/Linux disponibles pour tests ; iOS reste non validé sans environnement représentatif.
- **Planning :** l'ancienne cible du 31 janvier 2027 est remplacée comme urgence par le périmètre SIPER-first (décision 18); aucun nouvel échéancier n'est fixé avant G1–G4. MIC ne commence qu'après validation du parcours SIPER selon les gates séquentiels.
- **Références normatives :** `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`, `docs/16_GATES_ET_ECHEANCE_JANVIER_2027.md`, et [cahier 00–27](normatif-v1/README.md).
