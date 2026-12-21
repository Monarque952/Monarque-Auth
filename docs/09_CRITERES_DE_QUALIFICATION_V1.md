# 09 — Portes de qualification de la V1 et preuves de sécurité

**Version : 0.4 — 18 octobre 2026.**
**Statut : critères adoptés par délégation.** État de gate actualisé le 20/12/2026 dans le tableau ci-dessous; les essais cités n'établissent que leur périmètre précis.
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
| **G1** | Baseline SIPER-first des chapitres 00–27, flux, menaces et contrats OpenAPI/SQL approuvés explicitement par le propriétaire le 19/12/2026. | **APPROUVÉ pour SIPER-first**. Les extensions restent proposées/reportées; aucun code applicatif avant feu vert G5. |
| **G2** | POC de qualification de Keycloak choisi (version corrigée et maintenue), WebAuthn, sujets pairwise, mapping Monarque, logout, mises à niveau; fédération seulement si conservée dans la portée SIPER; limites de test consignées. | PASS pour le candidat 26.8.3 en CI isolée; OIDC/PKCE, pairwise, client_credentials, passkey virtuelle, grants, rotation, backup/restore et upgrade/rollback patch prouvés. Physical devices, durable mapping implémenté et exploitation réelle exclus. Voir `normatif-v1/g2/DECISION_G2_ET_RESTANTS.md`. |
| **G3** | Référence Monarque Connect : inventaire des JWT/sessions/permissions et stratégie de transition documentaire ; aucune migration. | ÉTUDE G3 PASSÉE pour le code et le BFF connus sur `main`; transition vers Connect différée après G6 et aucune migration approuvée. L'inventaire complet des autres clients est exigé avant une migration. Voir `normatif-v1/gates/G3_REFERENCE_MONARQUE_CONNECT.md`. |
| **G4** | Matrice des privilèges/API, juridiction/données, budget et hébergement réels, DNS/SMTP, modèle de menace, secrets, sauvegardes/restore, runbooks et cible SLO/RPO/RTO approuvés. **Mono-hôte KVM2 vs OPS-102 : risque explicitement accepté le 21/12/2026, aucun SLA garanti.** | EN COURS : DNS/TLS Auth confirmés mais upstream absent, sauvegarde hPanel hebdomadaire avec restauration estimée à 2 h 46, coût/juridiction, mail et restauration Auth non prouvés. OPS-102 n'est plus un blocage autonome. Voir `normatif-v1/gates/G4_REGISTRE_PREUVES_ET_BLOCAGES.md`. |
| **G5** | Feu vert explicite, périmètre, traçabilité, CI et critères d'acceptation. | APPROUVÉ limité le 20/12/2026 pour développement/CI Auth local et synthétique; la décision du 21/12/2026 autorise le mono-hôte après les autres preuves et un Go/No-Go production distinct. G6 et les contrôles G4 restent obligatoires. |
| **G6** | Qualification technique de la livraison Auth centrée SIPER sur environnement isolé et données synthétiques ; tests indépendants du déploiement réel SIPER. | PASS technique synthétique sur CI isolée `50839026074` / SHA `a77e8da`; G7 réel et l'autorisation de trafic restent requis. |
| **G7** | **SIPER** devient le premier pilote applicatif réel après G6, selon les décisions 17–18 ; vérifier OIDC, mapping d'identité, isolement RH, révocation, sécurité et confidentialité. | NON EXÉCUTÉ — préflight documenté dans `PHASE_7_G7_SIPER_PILOTE.md`; autorisation écrite et environnement réel requis. |

## 2 bis. Spécifications additionnelles ratifiées le 31/10/2026

- **API First totale** : test HTTP de **toutes** les fonctions control plane V1, sans console Next.js installée/démarrée, avec authentification/autorisations serveur. Le login OIDC humain est distinct et n'est pas réimplémenté dans NestJS.
- Initialement **Hostinger KVM2 partagé**, aucun serveur additionnel avant mars 2027. OPS-102 est **non atteinte**; la décision propriétaire du 21/12/2026 accepte explicitement le risque mono-hôte et autorise la production sans en faire un blocage absolu. Les obligations légales, la sécurité et les mesures de reprise restent obligatoires.
- Budget additionnel <100 USD/mois et aucun nouvel hébergement financé avant mars 2027; aucun délai de livraison n'est fixé. Les coûts ne sont pas attestés sans devis et état réel des ressources.
- FR/EN, compte minimal, admin central unique + récupération, SMTP Hostinger Mail, domaine cible `auth.monarquegrp.com`.
- Android et Windows/Linux sont disponibles pour validation; iOS reste **non vérifié** sans test représentatif.
- **28 chapitres normatifs** : [index normatif](normatif-v1/README.md). G1 SIPER-first est approuvé; G2/G3 sont passés, G4 reste en cours sur ses preuves opérationnelles, G5 limité dev/CI est approuvé et G6 est PASS techniquement en synthétique (`50839026074`); G7 réel reste à obtenir.

## 3. Jeux de tests obligatoires avant G6

**Protocoles :** discovery, JWKS/rotation, issuer/audience, OIDC state/nonce, PKCE, redirect exact, erreurs/codes, CSRF, refus de grants interdits et sujets `(iss,sub)`. Tester le client humain effectivement retenu (BFF web recommandé si client web) et le client_credentials backend exigé par le contrat SIPER; client natif seulement après ajout explicite à la portée. Chaque plateforme annoncée supportée doit disposer d'un test représentatif; les autres sont reportées, pas implicitement certifiées.

**Identité :** inscription libre/invitation, email vérifié, username distinct, prévention de doublons, changement d'email, méthodes multiples, absence de fusion automatique, récupération de mot de passe et perte d'un MFA.

**Fédération :** OIDC/SAML de test, révocation de confiance et re-link sûr uniquement si un besoin est accepté dans une extension ultérieure; ces protocoles ne bloquent pas le premier parcours SIPER. Toute fédération retenue doit traiter les claims `email_verified` comme une preuve à valider.

**Sessions :** expiration 5 min, règles d'inactivité et durée absolue, rotation/replay, logout application/global, révocation depuis appareil perdu, délai d'accès résiduel, indisponibilité IdP et blocage des opérations sensibles.

**Délégations :** l'administrateur d'une app ne peut ni élever ses propres droits, ni consulter les credentials d'une autre app, ni devenir `realm-admin` ; organisation métier et membership restent strictement locales. Tests BOLA/IDOR, cross-tenant et scopes.

**Observabilité et infra :** restauration PostgreSQL + Keycloak, perte d'un nœud, perte DB primaire, clé compromise, corruption de journal, perte réseau, refus de surcharge, métriques sans PII, rotation secrets, upgrade/rollback, mesure RPO/RTO/SLO, simulation incident.

**Supply chain :** dépendances et SBOM, secrets scans, SAST, DAST ciblé, revue du code critique, audit externe indépendant recommandé avant diffusion à grande échelle.

## 4. Critères de sortie

- Aucune vulnérabilité `Critical` ou `High` confirmée et non traitée sur périmètre exposé ; les exceptions doivent être explicitement approuvées et documentées, jamais silencieuses.
- 100 % des scénarios de sécurité bloquants définis passent sur la version candidate, avec liens CI, journaux de test masqués, version des images, environnement et date.
- Mesures de performance faites sur un profil de charge défini ; aucun chiffre de capacité universelle extrapolé depuis des benchmarks externes.
- Sauvegarde/restauration démontrée ; RPO/RTO observés comparés aux cibles (15 min et 60 min) sur infrastructure représentative ; sinon **No-Go production**.
- En production réelle : multi-nœuds Keycloak, protections DB et point d'entrée, sécurité des surfaces d'administration retenues, analyse de confidentialité et avis juridique concernant localisation/transferts réalisés.
- Le propriétaire décide explicitement `APPROVED` ou `REJECTED` avant la construction et avant l'activation de tout trafic réel.

## 4 bis. Critères d'intégration ultérieure — MonarQue Investment Circle

MIC n'est plus le premier pilote. Ses critères restent applicables à son intégration ultérieure, après G6 et après validation du contrat SIPER–Auth.

- Contrat `docs/10_INTEGRATION_MONARQUE_INVESTMENT_CIRCLE.md` approuvé; client BFF Web confidentiel, API audience MIC et service M2M éventuel correctement enregistrés par environnement.
- Flux Authorization Code + PKCE S256, `state`/`nonce` et vérification de `issuer/audience`; tokens gardés côté serveur Web.
- Identité Auth existante sans invitation MIC => interdiction totale d'accéder aux projets et documents.
- Association `(issuer, subject)` sûre; `email_verified` contrôlé sans relier deux comptes par seule égalité d'adresse email.
- Rôle `OWNER` de MIC ne confère aucun privilège `realm-admin` Auth; DG/MEMBER restent permissions locales et révocables.
- Révocation MIC n'affecte pas les autres applications; suspension globale Auth a un effet borné et observé.
- Panne IdP : échec des nouveaux logins, API Rust MIC reste exécutable en mode headless; opérations critiques refuse-fermées.
- G6 Auth doit avoir des preuves indépendantes des tests MIC; les exigences de production Auth restent applicables. OPS-102 est un risque accepté pour le mono-hôte, tandis que les exigences de sécurité, reprise et conformité ne sont pas assouplies.

## 5. Prérequis réels non inventables

Les informations suivantes nécessiteront des mesures ou des données fournies au moment du déploiement : nom de domaine effectivement détenu, hébergeur/région effective, budget maximal, volumes/concurrence estimés, fournisseur de mail et preuves de délivrabilité, pays de résidence des utilisateurs, contrats de traitement et exigences légales spécifiques, parc cible iOS/desktop, projet exact du pilote. Il ne s'agit pas d'un blanc-seing pour coder avec des hypothèses non approuvées.
