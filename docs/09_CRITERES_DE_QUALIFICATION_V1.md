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
| **G1** | Cahier 00–27 rédigé (brouillon au 31/10/2026), revu, contrats OpenAPI/SQL/flux/menaces finalisés puis **approbation explicite**. | **Toujours ouvert** : les brouillons ne constituent pas l'approbation. Pas de code applicatif. |
| **G2** | POC de qualification de Keycloak choisi (version corrigée et maintenue), WebAuthn, fédération, sujets pairwise, mapping Monarque, logout, mises à niveau ; limites de test consignées. | Ne pas supposer fonctionnalité/configuration vérifiée. |
| **G3** | Référence Monarque Connect : inventaire des JWT/sessions/permissions et stratégie de transition documentaire ; aucune migration. | Ne pas modifier son backend. |
| **G4** | Matrice des privilèges/API, juridiction/données, budget et hébergement réels, DNS/SMTP, modèle de menace, secrets, sauvegardes/restore, runbooks et cible SLO/RPO/RTO approuvés. **Mono-hôte KVM2 vs OPS-102 : écart à traiter explicitement, aucun SLA garanti.** | Qualification et conformité effectives non prouvées. |
| **G5** | Feu vert explicite après G0–G4 ; plan de développement incrémental, traçabilité, CI et critères d'acceptation. | Aucun code applicatif avant G5. |
| **G6** | Qualification technique de la V1 sur environnement isolé, clients tests et données synthétiques. | Pas de déclaration de V1 prête sans preuves. |
| **G7** | **MonarQue Investment Circle** est le premier pilote applicatif réel désigné (amendement 31/10/2026), avec tests OIDC/BFF, droits MIC, révocation, sécurité; pilote uniquement après G6. | Pilote ne remplace pas G6 ; dépôt MIC existant avant V1 Auth explicitement admis. |

## 2 bis. Spécifications additionnelles ratifiées le 31/10/2026

- **API First totale** : test HTTP de **toutes** les fonctions control plane V1, sans console Next.js installée/démarrée, avec authentification/autorisations serveur. Le login OIDC humain est distinct et n'est pas réimplémenté dans NestJS.
- Initialement **Hostinger KVM2 partagé**, aucun serveur additionnel avant mars 2027. OPS-102 est **non atteint**; une exception interne écrite serait nécessaire pour prétendre accepter un lancement réel multi-apps sans cette protection, sans effacer les exigences légales.
- Budget cible <100 USD/mois de dépense supplémentaire, et objectif avant le 31/01/2027; des chiffres/délais ne sont pas attestés sans devis, état des ressources et tests.
- FR/EN, compte minimal, admin central unique + récupération, SMTP Hostinger Mail, domaine cible `auth.monarquegrp.com`.
- Android et Windows/Linux sont disponibles pour validation; iOS reste **non vérifié** sans test représentatif.
- **28 brouillons présents** : [index normatif](normatif-v1/README.md). G1/G2/G3/G4/G5/G6 restent ouverts jusqu'à preuves et approbation.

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
