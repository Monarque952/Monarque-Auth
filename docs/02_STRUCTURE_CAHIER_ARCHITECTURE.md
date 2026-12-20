# 02 — Structure normative détaillée du cahier d'architecture

**Objet :** modèle de la future spécification normative consolidée. Chaque chapitre ci-dessous doit être complété avec les contrats exacts, les exemples limites, les ADR correspondantes et les preuves d'acceptation. Le présent document est un *sommaire exécutable par la gouvernance*, pas une déclaration d'implémentation terminée.

## Convention commune à chaque chapitre

Chaque chapitre DOIT présenter :
1. **Objectif / portée / exclusions** et acteurs concernés.
2. **Décisions ratifiées** distinctes des hypothèses et propositions.
3. **Termes**, sources de vérité, modèle des données et invariants.
4. **Contrats externes** (entrée, sortie, erreurs, autorisation, versionnement).
5. **Scénarios nominaux et dégradés** ; interfaces de confiance et menaces.
6. **Exigences ID-XXX**, priorités et traçabilité jusqu'aux tests.
7. **Cas de test** et critères objectifs de validation.
8. **Dépendances**, limites, risques résiduels, décision ADR si nécessaire.
9. **Propriétaire de l'approbation** et date de revue.

Toutes les exigences sont rédigées en **DOIT / NE DOIT PAS / DEVRAIT / PEUT** (RFC 2119 / RFC 8174 comme convention de langage) et reliées à un identifiant unique. Aucune obligation « implicite ».

## Table des chapitres et livrables

| N° | Chapitre normatif | Éléments obligatoires à décider et figer | Livrable associé / preuve |
|---|---|---|---|
| 00 | Gouvernance documentaire | Identifiant de version, statut, matrice d'approbation, ADR, politique de changement, compatibilité ascendante | Registre ADR, changelog, inventaire des contradictions |
| 01 | Vision, périmètre et exclusions | Applications internes / partenaires, V1, V2+, hypothèses, limites d'indépendance, acteurs | Matrice exigences ↔ objectifs métier |
| 02 | Glossaire et sources de vérité | Personne, compte, credential, `issuer/sub`, client OAuth, session, organisation métier, membership, profil, entitlement | Glossaire normatif validé |
| 03 | Contexte et confiance | Flux externes, sous-systèmes, clients publics/confidentiels, opérateurs, fournisseurs fédérés, frontières de sécurité | Diagrammes C4/contextes et flux de données |
| 04 | Architecture logique et déploiement | IAM moteur, API propre, console, bases séparées, événements, reverse proxy, gestion secrets, dépendances | Diagrammes composant/déploiement + justification |
| 05 | Registre mondial des identités | ID immuable, username, emails vérifiés, téléphone optionnel, normalisation, unicité, états, anti-doublons | Schémas et automates d'identité |
| 06 | Identifiants et authentificateurs | Password, Argon2id si applicable, WebAuthn/passkeys, TOTP, enrollment et rotation, anti-takeover | Parcours et tests de sécurité |
| 07 | Inscription / vérification / récupération | Libre ou invitation, validation email, changement de canal, recovery, défense anti-énumération | Machines d'état + abus/tests |
| 08 | Fédération d'entreprise | IdP OIDC/SAML, metadata/keys, trusts, erreurs, provisionnement, unlink, désactivation, politique `email_verified` | Contrat de fédération + cas de reprise de compte |
| 09 | Clients et autorisations OAuth | Registration, client type, PKCE, audiences, scopes, grants permis/interdits, consentement, rotation secrets | Registre clients et profils d'intégration |
| 10 | OIDC, SSO et UX login | Discovery, Authorization Code, UX cross-app, `prompt`, `max_age`, `acr/amr`, consentement, appareils | Parcours bout-en-bout Web/natif |
| 11 | Jetons, clés et validation | Issuer, audiences, JWKS, rotation `kid`, signatures autorisées, TTL, claims, introspection si nécessaire | Matrice claims + contrats validateurs |
| 12 | Sessions, logout, révocation | Session centrale, session client, refresh, replay, back-channel, latence de révocation, accès hors ligne | Automates + tests de révocation |
| 13 | Registre des applications / partenaires | Onboarding, preuves de propriété, environnements, approbation, API permissions, suspension, facturation éventuelle hors périmètre | Fiche d'enregistrement client et politique de consentement |
| 14 | Identités ↔ profils ↔ organisations | App-locale orgs, profils multiples, memberships, liaisons `(iss, sub)`, changements d'email, suppression | Modèle relationnel conceptuel et règles de cohérence |
| 15 | Autorisation hybride | Responsabilités Auth vs app, denial, contextes, scopes de ressource, exceptions, invalidation des droits | Matrice RACI, tests cross-tenant |
| 16 | Accès et administration déléguée | Central/global app admins, invitation, révocation, élévation, double validation si nécessaire, audit | Matrice des opérations autorisées |
| 17 | API propres et contrats publics | Namespace/API version, OpenAPI, idempotence, pagination, limites, `problem+json`, compatibilité et deprecation | OpenAPI + test de contrat |
| 18 | Événements et intégrations | Outbox ou mécanisme équivalent, signatures, retries, idempotence, versionnement, DLQ, consommateurs | Schémas événements + tests livraison |
| 19 | Sécurité et menaces | STRIDE/équivalent, MFA adaptative, phishing, brute force, credential stuffing, CSRF, SSRF, open redirects, incident response | Modèle de menaces + feuille de contrôles |
| 20 | Données et confidentialité | Inventaire PII, classification, accès, rétention, export/suppression, juridictions, sous-traitants | Registre des traitements à valider juridiquement |
| 21 | Console centrale | Recherche comptes, suspension, sessions, applications, IdP, délégations, audit, révision et approbations | Cahier fonctionnel admin V1 + tests RBAC |
| 22 | Observabilité / disponibilité / reprise | Logs, traces, métriques, alertes, backup, restore, SLO/RTO/RPO, runbooks, patches | Recette exploitation et simulation restauration |
| 23 | Stratégie de mise à niveau | Versions moteur, migrations de données, rollout, rollback, clés, compatibilité multi-clients | Plan de changement sans rupture |
| 24 | Migration des projets existants | Cartographie des comptes, mappings, dual-issuer éventuel, shadow mode, scénarios cutover/rollback | Rapport d'intégration par application |
| 25 | Plan de test et preuves | Unitaires, intégration, E2E, sécurité, property-based, charge, chaos, restauration, matrice de traçabilité | Gates CI + procès-verbaux de validation |
| 26 | Définition V1 / Roadmap | Minimum SSO + sécurité, fonctions admin réelles, seuils de qualité, exclusions futures, jalons | Backlog priorisé et critères Go/No-Go |
| 27 | ADR, risques et décisions ouvertes | Arbitrages des moteurs, alternatives rejetées, statut, responsables, date de révision, registres risques | Journaux de décision et clôture avant build |

## Exigences de sortie de la phase documentaire

**GATE-DOC-01 — Intégrité des exigences :** chaque exigence possède identifiant, statut, niveau normatif, propriétaire, justification, test et référence du chapitre.

**GATE-DOC-02 — Cohérence du modèle :** aucun composant ne possède simultanément et implicitement la source de vérité d'une organisation métier avec une application. Résoudre explicitement les éventuelles doubles projections.

**GATE-DOC-03 — Sécurité des protocoles :** schémas Web/natif/M2M vérifiés contre RFC 9700, RFC 8252, OIDC Core et politiques d'audience et de session.

**GATE-DOC-04 — Migration Monarque Connect :** stratégie de mapping d'identité, compatibilité JWT/`sub`, sessions, révocation et rollback écrite ; tests sans régression définis.

**GATE-DOC-05 — Moteur Keycloak :** matrice POC complétée ; adoption, rejet ou prolongation de l'étude décidé par ADR explicite.

**GATE-DOC-06 — Protection des données :** pays d'exploitation, données, stockage, rétention et circuit de suppression revus avec la compétence juridique appropriée.

**GATE-DOC-07 — Exploitation :** RPO, RTO, objectifs de service, stratégie de sauvegarde/restore et procédures d'urgence documentés.

**GATE-DOC-08 — Console :** périmètre exact de la V1 arrêté ; matrice des privilèges centrale/applicative relue.

**GATE-DOC-09 — Approbation :** revue globale, conflits fermés, ADR critiques validées. Le document final change de statut `DRAFT` à `APPROVED` uniquement avec approbation explicite.

**Important :** cette phase définit les preuves attendues, elle ne les présente pas comme déjà réussies.

## Complément V0.3 — intégration native des projets futurs

Les chapitres **09, 10, 12, 13, 14, 17, 25 et 26** doivent inclure :
- un **profil d'intégration greenfield** pour Next.js + backend, Kotlin/Android, clients desktop, FastAPI/Flask et M2M, sans supposer une technologie universelle ;
- la source de vérité des sujets OIDC et la liaison application-locale, les erreurs et les flux de récupération ;
- la configuration d'un nouveau client OAuth **approuvée** et cloisonnée par environnement ;
- les sessions côté application et la réponse aux suspensions/révocations globales, y compris limites hors ligne ;
- la séparation entre compte parental global et profil enfant local pour les produits comme THYSLO, sans transfert superflu de données de mineurs ;
- des exemples de contrats OpenAPI et tests de conformité par plateforme ;
- deux jalons distincts : qualification technique G6 de la livraison Auth centrée SIPER **avant** tout pilote réel, puis premier pilote réel G7 sur **SIPER**. La décision plus récente `docs/17_PRIORITE_SIPER_PREMIER_CONSOMMATEUR.md` et son cadrage de portée `docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md` remplacent la priorité MIC historique.

**GATE-DOC-10 — Greenfield :** parcours nominal et négatif d'une nouvelle application décrit et testable sans système d'authentification propriétaire parallèle.

**GATE-DOC-11 — Mineurs (si application concernée) :** frontière des comptes adultes, profils enfants, consentements et politiques d'accès approuvée avant toute donnée personnelle réelle ; vérification juridique distincte.

## Complément v0.4 — décisions déléguées

Les 28 chapitres restent **à rédiger intégralement** ; chaque chapitre DOIT intégrer les décisions adoptées dans [`08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`](08_DECISIONS_ARCHITECTURALES_ADOPTEES.md) et les preuves obligatoires de [`09_CRITERES_DE_QUALIFICATION_V1.md`](09_CRITERES_DE_QUALIFICATION_V1.md). L'adoption de Keycloak n'annule pas les exigences de revue et d'approbation finale du cahier.

## Réalisation documentaire du 31 octobre 2026

Les 28 chapitres 00–27 existent maintenant sous `docs/normatif-v1/` au statut de **PROJETS NORMATIFS EN ATTENTE DE REVUE G1**, complétés par annexes API, modèle conceptuel et déploiement. Leurs URLs sont répertoriées dans [l'index](normatif-v1/README.md). L'existence des documents ne remplace pas la production de l'OpenAPI exécutable, les revues, le POC G2, l'audit G4 ou l'approbation G5. Voir `docs/14_...`, `15_...`, `16_...`.
