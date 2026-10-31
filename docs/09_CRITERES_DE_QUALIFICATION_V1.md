# 09 — Portes de qualification de la V1 et preuves de sécurité

**Version : 0.4 — 18 octobre 2026.**  
**Statut : critères adoptés par délégation ; aucun essai n'est encore réalisé.**
**Référence des décisions :** [08 — Décisions architecturales adoptées](08_DECISIONS_ARCHITECTURALES_ADOPTEES.md).

## 1. Statuts explicites

- `DECIDED` : politique choisie par le propriétaire ou délégation.
- `SPECIFIED` : exigences, diagrammes, contrats et jeux de tests écrits.
- `IMPLEMENTED` : code/configuration réalisés et revus.
- `VERIFIED` : preuve test reproductible associée à une version et environnement.
- `PRODUCTION_APPROVED` : sécurité, juridique, exploitation et propriété ont accepté le risque résiduel.
- Un document `DECIDED` ou `SPECIFIED` ne peut pas déclarer une caractéristique `VERIFIED`.

## 2. Ordre des gates

| Gate | Critères obligatoires | Blocage |
|---|---|---|
| **G0** | Décisions adoptées, périmètre V1, documents réconciliés. | Contradiction normative. |
| **G1** | Cahier des chapitres 00–27 effectivement rédigé ; contrats OIDC/API et données, frontières de confiance, menace et scénarios d'échec ; approbation explicite. | Pas de code autorisé. |
| **G2** | POC de qualification de Keycloak choisi (version corrigée et maintenue), WebAuthn, fédération, sujets pairwise, mapping Monarque, logout, mises à niveau ; limites de test consignées. | Ne pas supposer fonctionnalité/configuration vérifiée. |
| **G3** | Référence Monarque Connect : inventaire des JWT/sessions/permissions et stratégie de transition documentaire ; aucune migration. | Ne pas modifier son backend. |
| **G4** | Matrice des privilèges console, juridiction/données, budget et hébergement réels, DNS/SMTP, modèle de menace, secrets, sauvegardes/restore, runbooks et cible SLO/RPO/RTO approuvés. | Pas de production avec identités réelles. |
| **G5** | Feu vert explicite après G0–G4 ; plan de développement incrémental, traçabilité, CI et critères d'acceptation. | Aucun code applicatif avant G5. |
| **G6** | Qualification technique de la V1 sur environnement isolé, clients tests et données synthétiques. | Pas de déclaration de V1 prête sans preuves. |
| **G7** | **MonarQue Investment Circle** est le premier pilote applicatif réel désigné (amendement 31/10/2026), avec tests OIDC/BFF, droits MIC, révocation, sécurité; pilote uniquement après G6. | Pilote ne remplace pas G6 ; dépôt MIC existant avant V1 Auth explicitement admis. |

## 3. Jeux de tests obligatoires avant G6

**Protocoles :** discovery, JWKS/rotation, issuer/audience, OIDC state/nonce, PKCE, redirect exact, erreurs/codes, CSRF, refus de grants interdits, clients Web BFF / natifs Android et iOS / desktop / M2M et sujets pairwise ; chaque plateforme annoncée supportée doit disposer d'un test de conformité représentatif.

**Identité :** inscription libre/invitation, email vérifié, username distinct, prévention de doublons, changement d'email, méthodes multiples, absence de fusion automatique, récupération de mot de passe et perte d'un MFA.

**Fédération :** OIDC et SAML de test, révocation de confiance, claims `email_verified` non fiables, re-link sûr, phishing/MFA step-up.

**Sessions :** expiration 5 min, règles d'inactivité et durée absolue, rotation/replay, logout application/global, révocation depuis appareil perdu, délai d'accès résiduel, indisponibilité IdP et blocage des opérations sensibles.

**Délégations :** l'administrateur d'une app ne peut ni élever ses propres droits, ni consulter les credentials d'une autre app, ni devenir `realm-admin` ; organisation métier et membership restent strictement locales. Tests BOLA/IDOR, cross-tenant et scopes.

**Observabilité et infra :** restauration PostgreSQL + Keycloak, perte d'un nœud, perte DB primaire, clé compromise, corruption de journal, perte réseau, refus de surcharge, métriques sans PII, rotation secrets, upgrade/rollback, mesure RPO/RTO/SLO, simulation incident.

**Supply chain :** dépendances et SBOM, secrets scans, SAST, DAST ciblé, revue du code critique, audit externe indépendant recommandé avant diffusion à grande échelle.

## 4. Critères de sortie

- Aucune vulnérabilité `Critical` ou `High` confirmée et non traitée sur périmètre exposé ; les exceptions doivent être explicitement approuvées et documentées, jamais silencieuses.
- 100 % des scénarios de sécurité bloquants définis passent sur la version candidate, avec liens CI, journaux de test masqués, version des images, environnement et date.
- Mesures de performance faites sur un profil de charge défini ; aucun chiffre de capacité universelle extrapolé depuis des benchmarks externes.
- Sauvegarde/restauration démontrée ; RPO/RTO observés comparés aux cibles (15 min et 60 min) sur infrastructure représentative ; sinon **No-Go production**.
- En production réelle : multi-nœuds Keycloak, protections DB et point d'entrée, sécurité de la console, analyse de confidentialité et avis juridique concernant localisation/transferts réalisés.
- Le propriétaire décide explicitement `APPROVED` ou `REJECTED` avant la construction et avant l'activation de tout trafic réel.

## 4 bis. Critères additionnels du pilote G7 — MonarQue Investment Circle

- Contrat `docs/10_INTEGRATION_MONARQUE_INVESTMENT_CIRCLE.md` approuvé; client BFF Web confidentiel, API audience MIC et service M2M éventuel correctement enregistrés par environnement.
- Flux Authorization Code + PKCE S256, `state`/`nonce` et vérification de `issuer/audience`; tokens gardés côté serveur Web.
- Identité Auth existante sans invitation MIC => interdiction totale d'accéder aux projets et documents.
- Association `(issuer, subject)` sûre; `email_verified` contrôlé sans relier deux comptes par seule égalité d'adresse email.
- Rôle `OWNER` de MIC ne confère aucun privilège `realm-admin` Auth; DG/MEMBER restent permissions locales et révocables.
- Révocation MIC n'affecte pas les autres applications; suspension globale Auth a un effet borné et observé.
- Panne IdP : échec des nouveaux logins, API Rust MIC reste exécutable en mode headless; opérations critiques refuse-fermées.
- G6 Auth doit avoir des preuves indépendantes des tests MIC; les documents de cadrage G0–G5 et les exigences de production Auth OPS-102/103 ne sont pas assouplis.

## 5. Prérequis réels non inventables

Les informations suivantes nécessiteront des mesures ou des données fournies au moment du déploiement : nom de domaine effectivement détenu, hébergeur/région effective, budget maximal, volumes/concurrence estimés, fournisseur de mail et preuves de délivrabilité, pays de résidence des utilisateurs, contrats de traitement et exigences légales spécifiques, parc cible iOS/desktop, projet exact du pilote. Il ne s'agit pas d'un blanc-seing pour coder avec des hypothèses non approuvées.
