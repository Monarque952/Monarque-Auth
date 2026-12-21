# G5 — Plan de livraison SIPER-first et décision de gate

**Revue : 21 décembre 2026.** **État de décision : G5 limité APPROUVÉ pour développement et CI ; déploiement mono-hôte autorisable après les preuves restantes. OPS-102 est un risque accepté et une évolution future, pas un blocage autonome.** La décision propriétaire autorise le code Auth SIPER-first local/CI sur données synthétiques et accepte le principe d'un déploiement mono-hôte après G4 applicable, G6 et Go/No-Go production.

## État des prérequis

| Gate | État | Pièce de preuve |
|---|---|---|
| G0 | PASS — cohérence documentaire réconciliée | README, docs 09/16 et index normatif synchronisés sur l'état observé |
| G1 | APPROUVÉ — SIPER-first | Décision propriétaire du 19/12/2026; contrats OpenAPI/SQL candidats approuvés comme conception |
| G2 | PASS — qualification technique limitée Keycloak 26.8.3; step-up ACR 2 PASS sur authentificateur virtuel | CI G2 [#50685716483](https://github.com/jupi-z/Monarque-Auth/actions/runs/50685716483); callback OIDC et claims `acr`/`auth_time` vérifiés. Appareils physiques et intégration control plane restent hors preuve. |
| G3 | PASS — étude documentaire Connect connue | `G3_REFERENCE_MONARQUE_CONNECT.md`; pas de migration et inventaire futur exigé avant toute transition |
| G4 | EN COURS | `G4_REGISTRE_PREUVES_ET_BLOCAGES.md`: capacité à 67 % après suppression du cache BuildKit inutilisé; DNS/TLS Auth confirmés mais upstream absent, restauration hPanel estimée à 2 h 46, coût complet/juridiction/mail/restauration applicative non démontrés; risque OPS-102 accepté séparément |
| G5 | APPROUVÉ — portée limitée dev/CI, mono-hôte autorisable | Décisions propriétaires des 20–21/12/2026; aucun déploiement n'est automatique, les preuves restantes et le Go/No-Go production sont obligatoires |

Le propriétaire a décidé le 20/12/2026 que le second hôte serait ajouté en mars 2027 et a explicitement autorisé le mono-hôte le 21/12/2026. Il autorise le code SIPER-first pour développement/CI isolés et un déploiement mono-hôte après les preuves restantes. Cette décision n'affirme aucune HA ni aucun SLA et ne dispense pas des contrôles G4, de G6 ou du Go/No-Go production.

## Avancement G5 observé

Le control plane inclut actuellement la base NestJS, la vérification des access tokens de contrôle, des lectures protégées des identités et applications, des métadonnées clients OAuth (`GET /applications/{id}/clients` et `GET /clients/{id}`), `GET /operations/{id}`, `GET /audit/events`, `GET /applications/{id}/access-grants`, ainsi que les commandes `POST /applications`, `/applications/{id}/approve` et `/applications/{id}/suspend` avec idempotence, opération, audit et outbox transactionnels. Les grants disposent maintenant des commandes `PUT /applications/{id}/access-grants/{identityId}` et `POST /applications/{id}/access-grants/{identityId}/revoke`; elles exigent le scope critique et le step-up, vérifient l'état actif de l'application et de l'identité, refusent les doublons et écrivent l'état, l'opération, l'audit et l'outbox dans une transaction. Les identités disposent aussi de `POST /identities/{id}/suspend`, `/restore` et `/revoke-sessions`, avec les mêmes protections et une réconciliation Keycloak explicitement asynchrone. Le worker outbox optionnel traite désormais les événements identité et grants lorsqu'il est explicitement activé, avec verrouillage concurrent sûr, lease de reprise après crash, retries bornés et dead-letter; la valeur `false` de configuration reste réellement désactivée et une configuration `production` refuse de démarrer si le worker est désactivé. Les événements d'application non supportés restent en attente. Ces routes modifient l'état global et publient un événement minimal; elles ne prétendent pas avoir appliqué l'état chez Keycloak sans worker activé et fournisseur joignable. La lecture des grants est paginée par curseur, limitée à l'application inscrite et ne renvoie que l'identité globale et l'état grossier du grant; les lectures clients ne renvoient ni secret ni référence de secret. `KeycloakAdminClient` gère les appels de compte de service et l'affectation/retrait de rôles de realm; le run [Auth control plane CI #50690667903](https://github.com/jupi-z/Monarque-Auth/actions/runs/50690667903) qualifie maintenant cet adaptateur contre un Keycloak 26.8.3 réel et éphémère, y compris le scope `kc-admin-api` requis. Le worker live, l'appel HTTP du control plane avec un token SIPER et le parcours métier restent à qualifier. La suite locale compte 40 tests passants, dont la couverture synthétique du worker outbox; le run CI ajoute un test Admin REST live et deux tests d'intégration PostgreSQL, puis vérifie les migrations idempotentes. Les commandes critiques appliquent `StepUpGuard` pour un ACR SIPER dédié et un `auth_time` de cinq minutes maximum. Le POC Keycloak G2 #50685716483 prouve maintenant le callback ACR 2 sur authentificateur virtuel, mais ce résultat n'est pas encore une qualification end-to-end du control plane; aucun appel critique réussi ni parcours métier SIPER n'est qualifié.

## Plan de développement autorisé sous le G5 limité

Le plan garde Monarque Auth seul en chantier et limite le produit à SIPER-first. Les étapes sont séquentielles, chacune fusionnée après CI et preuve de sortie.

1. **Base applicative et sécurité** — NestJS/TypeScript modulaire, migrations PostgreSQL séparées, configuration/health/readiness, validation, erreurs, audit et outbox; aucun secret en dépôt.
2. **Intégration Keycloak** — configuration reproductible versionnée, client Admin REST à privilèges minimaux, OIDC discovery/JWKS, Email vérifié, Authorization Code + PKCE S256, client_credentials SIPER, rotation et mapping d'audiences/scopes.
3. **Identité et grants** — UUID Monarque distinct; table unique `(issuer, subject)`, onboarding/suspension/récupération, approbation SIPER, refus par défaut; aucune liaison par email ni droit métier RH dans Auth.
4. **Full API headless** — opérations de gouvernance protégées/mfa/auditées et testées en HTTP sans Next.js; console éventuelle uniquement cliente.
5. **Sécurité, reprise et compatibilité** — tests cross-client/tenant, replay, mauvaise audience/issuer, retrait grant, révocation, indisponibilité Keycloak, sauvegarde/restauration et rollback des migrations, SBOM/secrets/SAST et documentation d'exploitation.
6. **G6 indépendant** — client OIDC BFF de référence et client M2M SIPER synthétiques, parcours complet selon `docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md`, mesures et matrice de preuves versionnées. Aucun endpoint réel SIPER ni donnée réelle avant G6 et autorisations distinctes.

Les lots de code doivent avoir un périmètre d'exigences traçable, une API/contrat, tests nominaux et négatifs, preuve CI sur le SHA proposé, migration/rollback documenté et critères d'acceptation. Aucun MIC, migration Monarque Connect, déploiement sur le VPS partagé ou intégration réelle SIPER n'est inclus. Les credentials et données restent synthétiques.

## Conditions avant G5 production et ouverture à des utilisateurs réels

- G4 clôturé avec mesures par service, marge disque/mémoire et absence d'impact aux workloads existants; DNS/TLS de `auth.monarquegrp.com` configuré et vérifié; mail transactionnel et politique DMARC décidés/testés; budget factuel attesté.
- Copie de sauvegarde et restauration applicative Auth représentative mesurées; écart RTO 60 min résolu ou accepté dans la matrice de risques; OPS-102 non satisfait reste affiché comme risque et évolution future, sans veto autonome.
- Juridiction, rôles de traitement, rétention et exposition des données RH acceptés avant toute donnée réelle; modèle de menace/runbooks/rotation de secrets revus.
- Version Keycloak corrigée revérifiée; décision de portée physique écrite; mapping durable et compatibilité G6 traçables dans les contrats et tests.
- Matrice de risques résiduelle acceptée explicitement par le propriétaire puis décision G5 production `APPROVED` consignée avant tout déploiement, trafic ou compte réel.

**Décision actuelle :** GO limité pour construire et qualifier le logiciel dans l'environnement local/CI synthétique. Le mono-hôte pourra obtenir un Go production après clôture des preuves G4 applicables, G6 et décision G5 production distincte ; la mise en place du second hôte et de la HA n'est pas une condition absolue. La date visée de mars 2027 n'est pas une qualification automatique.
