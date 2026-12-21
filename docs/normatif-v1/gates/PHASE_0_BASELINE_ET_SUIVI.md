# Phase 0 — Baseline et matrice de suivi Auth SIPER-first

**Date de clôture de la phase :** 21 décembre 2026  
**Branche de travail :** `monarque/phase-0-baseline`  
**Baseline contrôlée :** `main` / commit `2410f8743f59d969a8851f2d5e4c508709b36fde` (`2410f87`)  
**Portée :** préparation et suivi du G5 limité local/CI, puis G6 synthétique SIPER-first.

## 1. Décision de portée

La Phase 0 ne démarre aucun nouveau lot applicatif. Elle fixe la référence de travail et réconcilie les preuves disponibles. La décision propriétaire du 21/12/2026 amende ensuite la politique OPS-102 sans modifier la portée SIPER-first.

Inclus dans la référence courante :

- control plane NestJS/TypeScript ;
- PostgreSQL du control plane ;
- intégration Keycloak nécessaire à SIPER ;
- Full API headless ;
- identités globales, clients OAuth, grants, audit et outbox ;
- tests locaux/CI avec comptes et données synthétiques ;
- qualification G6 indépendante d'un déploiement SIPER réel.

Explicitement hors périmètre de développement courant :

- mise en place de la haute disponibilité multi-hôtes OPS-102, conservée comme évolution future ;
- déploiement sur le VPS partagé ;
- trafic ou données réelles ;
- intégration réelle SIPER avant G6 ;
- migration Monarque Connect ;
- code Investment Circle/MIC ;
- fédération d'entreprise réelle et clients natifs non nécessaires au parcours SIPER.

OPS-102 reste techniquement non satisfaite et constitue un risque G4 accepté. Selon la décision propriétaire du 21/12/2026, elle ne bloque plus la production à elle seule ; son absence ne vaut toutefois ni HA, ni SLA, ni preuve d'exploitation.

## 2. État de la baseline Git

| Contrôle | Résultat | Preuve |
|---|---|---|
| Branche active | `main` avant la Phase 0, puis branche documentaire dédiée | `git status`, `git branch` |
| Commit de référence | `2410f8743f59d969a8851f2d5e4c508709b36fde` | merge PR #48 |
| Dépôt propre avant travail | Oui | aucune modification locale observée |
| Worktrees | Un seul worktree du dépôt | `git worktree list` |
| Branche distante de travail existante | Aucune | `git branch -a` |
| Dernière CI control plane | PASS | run [#50690667903](https://github.com/jupi-z/Monarque-Auth/actions/runs/50690667903) |
| Dernière CI spécification | PASS | run [#50690667912](https://github.com/jupi-z/Monarque-Auth/actions/runs/50690667912) |

## 3. Statut des gates

| Gate | Statut contrôlé | Limite actuelle |
|---|---|---|
| G0 | PASS | Réconciliation documentaire effectuée par cette baseline |
| G1 | APPROUVÉ | Baseline SIPER-first et contrats candidats ; pas une preuve d'exécution |
| G2 | PASS limité | Keycloak 26.8.3 en CI isolée ; appareils physiques et control plane hors preuve |
| G3 | PASS documentaire | Aucune migration Connect autorisée |
| G4 | EN COURS | Restauration, SMTP, capacité, juridiction et exploitation restent ouverts ; le risque mono-hôte OPS-102 est accepté séparément |
| G5 | APPROUVÉ limité | Local/CI synthétique seulement ; aucun VPS, trafic réel ou usage commercial |
| G6 | PASS synthétique | Qualification isolée complète du contrat SIPER sur CI `50839026074` / SHA `a77e8da`; G7 réel reste différé |
| G7 | DIFFÉRÉ | Premier parcours SIPER réel après G6 |

## 4. Couverture du contrat Full API (snapshot de clôture Phase 0)

Le contrat OpenAPI candidat contient 26 opérations. Le control plane expose actuellement 19 routes.

### Routes présentes

- health : 2 ;
- identités : 5 ;
- applications, clients en lecture et grants : 10 ;
- opérations et audit : 2.

### Routes absentes à traiter en Phase 1

- `POST /identities` — provisionnement d'identité ;
- `POST /applications/{applicationId}/activate` ;
- `POST /applications/{applicationId}/clients` ;
- `PATCH /clients/{clientRegistrationId}` ;
- `POST /clients/{clientRegistrationId}/activate` ;
- `POST /clients/{clientRegistrationId}/approve` ;
- `POST /clients/{clientRegistrationId}/suspend`.

La couverture de présence de la baseline Phase 0 était donc de **19/26 = 73,1 %**. Ce chiffre est un snapshot historique ; la Phase 1 l'a porté à 26/26. Cette mesure ne remplace pas la qualification fonctionnelle : toutes les routes doivent encore être testées en HTTP avec des tokens Keycloak synthétiques.

## 5. Matrice SIPER-first

| Exigence | Statut | Preuve disponible | Écart à traiter |
|---|---|---|---|
| SIPAUTH-001 OIDC humain/PKCE | IN_PROGRESS | G2 OIDC/PKCE isolé | HTTP control plane et client de référence G6 |
| SIPAUTH-002 clients humains/service | IN_PROGRESS | G2 client_credentials ; lecture clients Auth | mutations clients et tests par environnement |
| SIPAUTH-003 liaison `(issuer, subject)` | IN_PROGRESS | schéma et lecture de sujet externe | provisionnement, collision, révocation et reprise |
| SIPAUTH-004 email vérifié/récupération/MFA | IN_PROGRESS | création Keycloak avec action de vérification ; step-up testé | parcours complet d'inscription/récupération |
| SIPAUTH-005 identité globale/suspension | IN_PROGRESS | routes de suspension et worker synthétique | worker live et vérification E2E |
| SIPAUTH-006 autorisation locale SIPER | IN_PROGRESS | frontière Auth/SIPER documentée | G6 avec fixtures d'autorisation et refus négatifs |
| SIPAUTH-007 M2M `siper:service` | IN_PROGRESS | POC G2 | émission/validation dans le control plane et rotation |
| SIPAUTH-008 Full API headless | IN_PROGRESS | 26/26 routes, guards, audit, idempotence | matrice HTTP complète et preuve G6 |
| SIPAUTH-009 sauvegarde/restauration/révocation | BLOCKED | éléments G4 documentaires | restauration représentative et mesures avant toute donnée réelle |

## 6. Preuves techniques contrôlées

- suite locale control plane : 40 tests passants ;
- typecheck et build : passés sur la baseline ;
- adaptateur Keycloak Admin REST : test réel éphémère en CI ;
- PostgreSQL : migration appliquée deux fois et tests d'intégration CI ;
- G2 : OIDC, PKCE, pairwise, client_credentials, grants, passkey virtuelle, rotation et restauration isolée ;
- G4 : aucun service Auth déployé ; `auth.monarquegrp.com` reste volontairement `503 not_deployed`.

## 7. Blocages conservés

Ces éléments ne doivent pas être masqués par l'avancement du code :

- OPS-102 non satisfait sur l'hôte unique, mais accepté comme risque et évolution future ;
- G4 reste en cours sur les preuves opérationnelles hors OPS-102 ;
- SMTP non testé en délivrabilité réelle ;
- restauration Auth et RPO/RTO non mesurés ;
- absence d'upstream Auth sur le VPS ;
- arbitrage du profil `typ` JWT avant G6 ;
- absence de qualification G6 du parcours complet ;
- absence d'autorisation pour des données RH réelles.

## 8. Critères de clôture de Phase 0

La Phase 0 est considérée clôturée lorsque :

1. `main`, le commit de référence, les workflows et les gates sont identifiés ;
2. le périmètre SIPER-first et les exclusions sont écrits ;
3. les divergences documentaires connues sont corrigées ;
4. la couverture OpenAPI/routes est chiffrée ;
5. chaque exigence SIPAUTH-001 à SIPAUTH-009 possède un statut et un écart ;
6. aucune branche ou worktree historique inutile n'est conservé ;
7. la CI de la modification documentaire passe sur le commit fusionné.

La Phase 1 documentaire est clôturée ; l'implémentation Full API correspondante est suivie dans [PHASE_1_FULL_API_IMPLEMENTATION.md](PHASE_1_FULL_API_IMPLEMENTATION.md). La qualification HTTP/G6 reste distincte.

## 9. Preuve de clôture post-merge

- PR de Phase 0 : [#49](https://github.com/jupi-z/Monarque-Auth/pull/49), fusionnée ;
- SHA fusionné sur `main` : `965c2b527e3b74c10d578de89880386430d8bf35` (`965c2b5`) ;
- CI post-merge Specification CI : [run #50763001402](https://github.com/jupi-z/Monarque-Auth/actions/runs/50763001402), PASS ;
- branche `monarque/phase-0-baseline` : supprimée distante et absente des branches locales ;
- worktree restant : dépôt principal uniquement, sur `main`, propre.

La Phase 0 est donc clôturée pour la baseline documentaire. La Phase 1 peut commencer sur une nouvelle branche dédiée, sans réutiliser la branche supprimée.
