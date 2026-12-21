# Phase 7 — pilote réel G7 SIPER

**État : QUALIFICATION SYNTHÉTIQUE PARTIELLE — parcours mono-hôte exécuté ; production NO-GO.**

G7 est le premier parcours SIPER réel après la qualification technique G6. Il
doit rester limité à des comptes, organisations et données synthétiques jusqu'à
la décision de lancement correspondante. Cette phase ne donne aucun droit métier
à un utilisateur simplement authentifié et ne remplace ni G4 ni le Go/No-Go de
production.

## Baselines vérifiées

| Élément | Valeur | Preuve / limite |
|---|---|---|
| Monarque Auth G6 | merge `583d7a170c0a9237f08574e44f2b44e592ef5050` | G6 post-merge `50840130303` PASS |
| SIPER déployé | `main` / `42ee184c61e774e84b2787cca192cd46c3f6f78d` | SIPER CI `50850147275` et Security `50850147220` PASS |
| SIPER checkout local | branche `monarque/workflow-notifications` / `af2a4f4` | non canonique pour G7, non utilisé |
| Contrat de token | `siper-api` + `siper:access` humain ; `siper-api` + `siper:service` M2M | issuer et subject exacts ; claims RH interdits côté Auth |

## Exécution du pilote synthétique

Le 21/12/2026, l'autorisation opérationnelle a été donnée par le propriétaire
dans le fil de travail. Un environnement jetable a ensuite été déployé sur le
VPS mono-hôte, sans donnée réelle :

- Auth `86b90fe41c9915c008eb081e1574041fc07d16a4`, Keycloak 26.8.3, realm
  `monarque-siper-g7`, discovery HTTPS et `/control/api/v1/health/{live,ready}`
  répondant 200 ;
- SIPER `42ee184c61e774e84b2787cca192cd46c3f6f78d`, API loopback `127.0.0.1:3200`,
  PostgreSQL et worker séparés ; `/health` et `/health/ready` répondant 200 ;
- bootstrap SIPER contrôlé : organisation synthétique, membership HUMAN actif,
  résolution exacte `(issuer, subject)` et permissions HR détenues par SIPER ;
- parcours humain Authorization Code + PKCE S256 puis `GET /organization` et
  `GET /employees` : 200 ; parcours service `client_credentials` : token émis,
  sans claims RH, puis refus métier 403 faute de membership ; token invalide :
  401 ; avec un second tenant synthétique, le même token est refusé 403 et la
  désactivation temporaire du membership local est refusée 403, puis restaurée.

## Préconditions bloquantes

1. Autorisation écrite distincte du détenteur des droits SIPER couvrant le test,
   l'intégration et le déploiement éventuel. L'autorisation opérationnelle du
   propriétaire est enregistrée dans le fil ; la portée juridique de la licence
   SIPER doit encore être confirmée par son détenteur si ce n'est pas le
   propriétaire.
2. Décision du commit SIPER canonique et environnement de pilote isolé : PASS
   pour `42ee184c…`, sans utiliser le checkout local de fonctionnalité.
3. Issuer Monarque Auth HTTPS, discovery/JWKS, clients et secrets hors dépôt :
   PASS pour le realm synthétique G7.
4. Instance SIPER isolée avec PostgreSQL séparée, fixtures synthétiques et
   bootstrap contrôlé : PASS pour le pilote mono-hôte ; aucun accès direct à la
   base Auth.
5. Acceptation écrite des risques, de la conservation, de la juridiction, des
   journaux et de la fenêtre d'accès résiduel avant toute donnée réelle.

## Matrice de preuves G7

| ID | Preuve requise | Critère d'acceptation | État |
|---|---|---|---|
| G7-01 | Discovery et JWKS | HTTPS, issuer exact, clé RS256 vérifiable par SIPER | PASS — vérifié par le runtime SIPER et les appels 200 |
| G7-02 | Humain Authorization Code + PKCE | token access avec `iss`, `sub`, `aud=siper-api`, `typ=Bearer`, `azp` approuvé et `siper:access` | PASS — PKCE S256, claims contrôlés, API métier 200 |
| G7-03 | Backend `client_credentials` | client confidentiel dédié, `siper:service`, `aud=siper-api`, aucun claim humain/RH | PASS — claims contrôlés, membership métier refusé 403 |
| G7-04 | Rejets négatifs | mauvais client, issuer, audience, scope, redirect, PKCE et ID token refusés | PARTIEL — token invalide 401 et service sans membership 403 ; matrice complète à compléter |
| G7-05 | Rotation JWKS | ancien token vérifiable selon la politique, nouvelle clé observée, aucune clé privée exposée | OUVERT — rotation non exécutée |
| G7-06 | Révocation et suspension | grant SIPER, identité Auth, expiration et membership local testés avec fenêtre résiduelle observée | PARTIEL — suspension du membership local : 403 puis restauration ; fenêtre de révocation/expiration et suspension de l'identité Auth restent à mesurer |
| G7-07 | Bootstrap SIPER | organisation et premier membership créés par le workflow de confiance, sans secret dans Git | PASS — bootstrap synthétique exécuté hors dépôt |
| G7-08 | Parcours E2E jetable | navigateur humain puis API SIPER, résolution `(issuer, subject)`, organisation/établissement/permission et refus cross-tenant | PASS — parcours mono-tenant 200, refus service 403 et refus cross-tenant 403 ; fixtures restaurées |

## Procédure de sortie

Le pilote ne pourra passer `PASS` qu'après production de journaux masqués,
versions, SHA, URLs d'environnement, fixtures, résultats positifs et négatifs,
mesure de la fenêtre de révocation, preuve de restauration et rapport de sécurité.
Le propriétaire devra ensuite accepter la matrice de risques et consigner un
Go/No-Go séparé. L'absence d'OPS-102 reste un risque mono-hôte accepté, mais ne
supprime aucune des autres conditions.

## Décision actuelle

G6 est PASS techniquement en synthétique. Le sous-ensemble G7 mono-hôte est
exécuté et documenté avec des fixtures synthétiques ; G7 reste partiel pour la
rotation JWKS et la mesure de la fenêtre de révocation/expiration et de la
suspension de l'identité Auth. Aucun compte réel, aucune donnée RH réelle et
aucun trafic commercial ne sont autorisés. Le Go/No-Go production reste
**NO-GO** tant que G4, la restauration, l'exploitation et ces preuves
complémentaires ne sont pas acceptés séparément. OPS-102 reste un risque
mono-hôte accepté et recommandé, pas un blocage à lui seul.
