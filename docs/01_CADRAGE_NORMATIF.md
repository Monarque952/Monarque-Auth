# 01 — Cadrage normatif Monarque Auth

**Version :** 0.4 — 18/10/2026
**Nature :** base de spécification ; non approuvée pour exécution.
**Objectif :** construire un service IAM / fournisseur d'identité indépendant, sous contrôle de Monarque Group / LTEX, consommable par applications internes et partenaires autorisés.

## A. Décisions confirmées (registre ADR)

| ID | Énoncé | État | Limite de la décision |
|---|---|---|---|
| ADR-001 | **Adopter Keycloak** comme moteur interne OIDC/IAM. | [VALIDÉ — 18/10/2026] | Version candidate et topologie détaillées dans `08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` ; qualification et déploiement non réalisés. |
| ADR-002 | En V1, l'**email vérifié est obligatoire au démarrage** pour les comptes humains. | [VALIDÉ] | Le parcours de fédération doit préciser comment la vérification est prouvée ; un attribut email fourni ne suffit pas automatiquement. |
| ADR-003 | **Étudier Monarque Connect en priorité** comme première intégration. | [VALIDÉ] | L'étude n'autorise ni changement de code ni migration immédiate. |
| ADR-004 | Les **organisations métier appartiennent à chaque application**. | [VALIDÉ] | Le fournisseur d'identité ne devient pas l'annuaire métier central. |
| ADR-005 | Le service est autonome, auto-hébergé sur VPS/serveur dédié maîtrisé et ouvert aux applications internes et partenaires autorisés. | [VALIDÉ] | Les prestataires d'infrastructure et de messagerie seront évalués sans dépendance IAM propriétaire obligatoire. |
| ADR-006 | Web, mobile, desktop et machine-à-machine sont des catégories de clients cibles. | [VALIDÉ] | Toutes les catégories doivent être prises en compte par l'architecture V1 ; profondeur des pilotes à préciser. |
| ADR-007 | SSO V1, mots de passe, passkeys et fédération d'entreprise ; comptes globaux et accès contextuels. | [VALIDÉ] | Une « session unique » ne garantit pas la connexion silencieuse entre appareils ni navigateurs séparés. |
| ADR-008 | Inscriptions publiques et sur invitation selon l'application ; accès attribués selon politique locale ; modèle hybride d'autorisations. | [VALIDÉ] | L'inscription d'un utilisateur ne crée pas automatiquement un client OAuth ni un rôle métier. |
| ADR-009 | Multi-organisations, profils multiples selon l'application, administration centrale + administration déléguée à chaque application. | [VALIDÉ] | Périmètres et pouvoirs délégués restent à spécifier. |
| ADR-010 | MFA contextuelle, vérification progressive, récupération autonome par canal vérifié, journal d'audit contrôlé. | [VALIDÉ] | Niveaux d'assurance, facteurs et délais sont ouverts. |
| ADR-011 | Console administrative complète pour le périmètre fonctionnel V1, résilience progressive, sécurité/confidentialité/fiabilité non négociables. | [VALIDÉ] | Pas de promesse de zéro panne ; objectifs RPO/RTO/SLO non fixés. |
| ADR-012 | Première livraison = documents de spécification, pas du code. | [VALIDÉ] | La réalisation ne commence qu'après revue et approbation explicites. |
| ADR-013 | Chaque nouvelle application autorisée **DOIT intégrer Monarque Auth nativement** dès sa première version nécessitant une identité, sans créer un second fournisseur d’identité local. | [VALIDÉ] | Les données et permissions métiers restent locales ; mode anonyme autorisé si décidé explicitement. |
| ADR-014 | **Priorité pilote initiale MIC, remplacée par SIPER** selon les décisions 17–18 : G6 Auth centrée SIPER, puis pilote réel SIPER G7 ; MIC ultérieur. | [AMENDEMENT HISTORIQUE DU 31/10/2026, PRIORITÉ REMPLACÉE LE 18–19/12/2026] | `docs/11` conserve l'historique ; la priorité actuelle est dans `docs/17` et `docs/18`. |
| ADR-015 | Les recommandations architecturales précédentes sont acceptées comme **direction de conception**. | [VALIDÉ] | Elles ne valent pas acceptation tacite d’un choix de moteur, d’une valeur SLO, d’une politique de rétention ni d’une topologie non vérifiée. |

## B. Frontières de responsabilité — règle fondamentale

### Monarque Auth [VALIDÉ sur le principe, détail PROPOSÉ]
- Porte l'**identité globale** et son cycle de vie : identifiant interne stable, identifiants de connexion, preuves de vérification, authentificateurs, facteurs, fédérations, sessions centrales, sécurité de la connexion.
- Enregistre les **clients applicatifs approuvés** et leurs politiques OIDC/OAuth : URI de redirection, audiences, autorisations sollicitées, type de client, niveau d'assurance, restrictions.
- Gère les **accès globaux** à une application et les décisions d'administration centrale.
- Publie les événements de sécurité, de changement d'identité et de révocation nécessaires à l'intégration, sans divulguer de données métier.
- Fournit console d'administration et API de contrôle ; tout accès administratif demeure explicitement autorisé et audité.

### Chaque application métier [VALIDÉ]
- Possède **ses organisations métier**, établissements, rôles, permissions, politiques d'abonnement, ressources et contraintes d'accès fines.
- Possède les profils contextuels et affiliations métier ; elles sont identifiées par une liaison stable à une identité reconnue (`issuer`, `subject`) et, si nécessaire, par une référence interne indépendante du moteur.
- Vérifie l'authenticité du jeton, puis **recalcule ou vérifie son autorisation métier courante**, sans considérer le SSO comme une autorisation d'agir.
- Gère ses événements métier et sa propre politique d'inactivation d'une affiliation.

### Partenaires [PROPOSÉ]
- N'accèdent qu'aux protocoles standardisés et à des APIs de contrôle approuvées.
- Ne disposent ni d'un accès direct au stockage IAM ni des identifiants internes d'autres applications.
- Reçoivent par défaut des attributs minimaux et, lorsque techniquement viable, des identifiants de sujet OIDC *pairwise*.

## C. Exigences fonctionnelles structurées et traçables

| ID | Critère normatif | État | Preuve d'acceptation envisagée |
|---|---|---|---|
| ID-001 | Toute personne dispose d'une identité logique stable, non dérivée de son email, téléphone ou pseudonyme. | [PROPOSÉ] | Modifier ces attributs sans changer la liaison au compte. |
| ID-002 | L'inscription locale V1 exige la vérification d'une adresse email avant l'activation de l'accès normal aux applications. | [VALIDÉ] | Refus d'activation d'un compte `email_unverified`; acceptation après validation du lien à usage unique. |
| ID-003 | Le nom d'utilisateur est un identifiant de connexion configurable, distinct de l'ID technique. | [VALIDÉ sur le besoin, politique ouverte] | Renommer le pseudonyme sans casser les relations applicatives. |
| ID-004 | Plusieurs facteurs/méthodes de connexion peuvent être associés au même compte par parcours sécurisé. | [PROPOSÉ] | Ajout d'une passkey après réauthentification, journalisation, notification. |
| ID-005 | Un même compte peut être lié à plusieurs applications et à plusieurs organisations distinctes. | [VALIDÉ] | Même personne, rôles distincts dans deux organisations métier. |
| ID-006 | Une application décide si un utilisateur possède un ou plusieurs profils dans son périmètre. | [VALIDÉ] | Deux profils distincts dans une application, sans duplication du compte global. |
| ID-007 | L'accès initial à une application dépend de sa politique `public`, `invitation`, `approbation` ou combinaison documentée. | [VALIDÉ sur le principe] | Absence d'accès non sollicité après création du compte global. |
| ID-008 | La fédération d'identité d'entreprise est prise en charge ; la liaison locale exige des preuves suffisantes. | [VALIDÉ sur le périmètre ; détails ouverts] | Même email présenté par IdP non fiable ne déclenche aucune fusion automatique. |
| ID-009 | Les profils administrateurs centraux et administrateurs applicatifs sont séparés. | [VALIDÉ] | Admin application A ne peut modifier identité globale ni client B. |
| ID-010 | Une récupération autonome repose sur un canal précédemment vérifié et des vérifications adaptées au risque. | [VALIDÉ sur le principe ; procédure ouverte] | Tests de récupération, d'abus et de verrouillage. |

## D. Protocoles et clients

| ID | Proposition de contrat | État |
|---|---|---|
| PROTO-001 | Authentification fédérée des applications par OIDC, découverte et JWKS standardisés. | [PROPOSÉ] |
| PROTO-002 | Authorization Code + PKCE (S256), validation `state`/`nonce` selon le protocole, URI de redirection exactes. | [PROPOSÉ] |
| PROTO-003 | Pour Web à backend contrôlé : client confidentiel et architecture Backend-for-Frontend si adaptée ; aucune fuite de secrets au navigateur. | [PROPOSÉ] |
| PROTO-004 | Mobile/desktop : client public, navigateur système et redirection vérifiée, sans secret client incorporé au binaire. | [PROPOSÉ] |
| PROTO-005 | Pour machine-à-machine : clients confidentiels et grant `client_credentials` avec identité de service, sans `sub` humain simulé. | [PROPOSÉ] |
| PROTO-006 | Password grant (ROPC) et Implicit grant interdits dans les intégrations nouvelles. | [PROPOSÉ] |
| PROTO-007 | Validation stricte signature, algorithme accepté, `iss`, `aud`, `exp`, `nbf` si présent, contexte et autorisation applicative. | [PROPOSÉ] |
| PROTO-008 | `sub` OIDC peut être *pairwise* par partenaire : conserver les références sous forme `(issuer, subject)` ; ne pas supposer que le `sub` est universel. | [PROPOSÉ] |
| PROTO-009 | SSO V1 pour parcours compatibles à travers la session IdP ; absence de garantie de session commune entre appareils/navigateurs. | [VALIDÉ pour SSO ; borne technique PROPOSÉE] |
| PROTO-010 | API administrative Monarque Auth propre, versionnée et distincte des endpoints protocolaires du moteur ; contrat OpenAPI. | [PROPOSÉ] |

Références : RFC 9700, RFC 8252, RFC 8725 et OpenID Connect Core (voir `06_SOURCES.md`).

## E. Autorisation et organisations

**Invariant [VALIDÉ] :** organisation métier, membership, établissement, rôle métier, scope de ressources et permissions fines restent gérés par le système propriétaire.

**Pipeline de contrôle [PROPOSÉ] :**
1. Valider le jeton reçu, sa provenance, son audience, sa durée et son client.
2. Identifier le sujet accepté par l'application (mapping `issuer + sub → local_user_id`).
3. Vérifier l'état de l'accès applicatif et les restrictions globales pertinentes.
4. Résoudre l'organisation/établissement **demandé explicitement**, sans faire confiance à l'identifiant transmis comme preuve.
5. Revalider membership, statut, rôle, permissions et scopes métier auprès de la source métier.
6. Refuser par défaut en cas de doute, donnée manquante, conflit ou indisponibilité du contrôle requis.

**Important :** les entités « Organization » que peut proposer Keycloak ne remplacent **pas** les organisations de Monarque Connect, d'ImmoTala ou d'un autre métier. Le périmètre et la finalité d'une éventuelle utilisation de l'objet Keycloak doivent être justifiés dans l'ADR du moteur.

## F. Authentification, MFA, comptes et sessions

| ID | Règle cible | État |
|---|---|---|
| SEC-001 | MFA de niveau approprié selon utilisateur, application et sensibilité ; élévation (`step-up`) possible. | [VALIDÉ pour politique au risque, modalités PROPOSÉES] |
| SEC-002 | Passkeys / WebAuthn prises en charge ; capacité de vérifier leurs propriétés avant de les qualifier de résistantes au phishing. | [VALIDÉ pour passkeys, détails PROPOSÉS] |
| SEC-003 | Vérification de récupération indépendante d'une seule assertion email non fiable. | [PROPOSÉ] |
| SEC-004 | Liaison ou dissociation d'un IdP, d'un email ou d'un authentificateur = action sensible : réauthentification et audit. | [PROPOSÉ] |
| SEC-005 | Suspension **globale**, suspension **par application** et suspension **d'appartenance métier** sont distinguées. | [PROPOSÉ] |
| SEC-006 | Déconnexion d'une application et déconnexion globale sont deux opérations distinctes. | [PROPOSÉ] |
| SEC-007 | Révocation des sessions renouvelables et notification aux clients compatibles ; durée d'exposition résiduelle des jetons d'accès explicitée. | [PROPOSÉ] |
| SEC-008 | Aucun mot de passe, jeton brut, secret ou payload privé dans les logs. | [PROPOSÉ] |
| SEC-009 | Rate limiting, anti-énumération, anti-automatisation et suivi des abus sont exigés pour les parcours sensibles. | [PROPOSÉ] |
| SEC-010 | Comptes d'urgence d'administration contrôlés, testés, tracés et protégés. | [PROPOSÉ] |

## G. Sécurité des données, confidentialité, exploitation

| ID | Règle cible | État |
|---|---|---|
| DATA-001 | Collecter uniquement les données nécessaires à l'identité et aux obligations définies. | [PROPOSÉ] |
| DATA-002 | Classer les données (identifiants, facteurs, journaux, preuves, métadonnées applicatives) et contrôler leur accès. | [PROPOSÉ] |
| DATA-003 | Distinguer données d'identité, données métier des applications, secrets et clés cryptographiques. | [PROPOSÉ] |
| DATA-004 | Définir politiques de conservation, export, correction, suppression et preuve d'effacement selon droit applicable. | [OUVERT] |
| OPS-001 | VPS/serveur dédié sous contrôle opérateur, TLS, accès de gestion restreints, secrets hors Git, backups chiffrés et surveillance. | [VALIDÉ pour hébergement ; contrôles PROPOSÉS] |
| OPS-002 | Tester la restauration des sauvegardes et la rotation de clés avant la mise en production. | [PROPOSÉ] |
| OPS-003 | Définir SLO, RPO, RTO, disponibilité acceptable et mécanisme de réponse aux incidents. | [OUVERT] |
| OPS-004 | Documenter les procédures de changement de version, rollback, désastre, fin de vie de dépendance et reconstruction. | [PROPOSÉ] |
| OPS-005 | Séparer environnements et jeux de données ; jamais d'identités réelles en développement sans base légitime et protections. | [PROPOSÉ] |

## H. Hors périmètre de la première implémentation — proposé, non acté

- Développement d'un protocole IAM/cryptographique propriétaire.
- Migration simultanée de tous les systèmes existants.
- Centralisation des organisations, factures, CRM, patrimoines ou permissions métier locales.
- Fédération et connexion avec tous les fournisseurs sociaux dès le démarrage.
- OTP SMS obligatoire en V1 ; rester extensible mais non dépendant du SMS.
- Disponibilité multi-région sans exigences RTO/RPO/budget correspondantes.

## I. Registre historique des décisions ouvertes — résolu au cadrage v0.4

`OPEN-001` — **RÉSOLU : Keycloak choisi, qualification maintenue** ; `OPEN-002` — source de vérité pour l'ID global stable, plus stratégie en cas de remplacement du moteur ; `OPEN-003` — stratégie des sujets pairwise pour partenaires ; `OPEN-004` — sémantique des suspensions et révocations ; `OPEN-005` — règles de trust et de liaison des IdP externes ; `OPEN-006` — garantie d'émission et de livraison des notifications d'audit ; `OPEN-007` — mode d'administration déléguée et consentement ; `OPEN-008` — RPO, RTO, SLO, budget et secrets ; `OPEN-009` — exigences juridictionnelles et localisation ; `OPEN-010` — liste effective des fonctionnalités comprises dans la « console complète » V1.

Aucune question ouverte de classe critique n'est autorisée à être « résolue » par une valeur implicite au moment de l'implémentation.

**Supersession v0.4 :** les points OPEN-002 à OPEN-010 sont tranchés par délégation dans `08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` (identité stable, pairwise, révocations, trusts, outbox, délégation, objectifs de service, garde-fous confidentialité et console). Les valeurs réelles de déploiement, fournisseur, régions, contraintes juridiques et benchmarks demeurent des **prérequis factuels** à vérifier, non des décisions implicitement prises. Cette section demeure comme historique.

## J. Nouvelle application intégrée dès la conception — décision V0.3

**[VALIDÉ]** Le fournisseur Monarque Auth doit être utilisable par toute nouvelle application (Web, PWA, native mobile, desktop ou API) dès son premier incrément avec utilisateurs authentifiés. Aucune nouvelle application ne crée une deuxième source de vérité pour les mots de passe, passkeys ou sessions centrales.

**[VALIDÉ]** L'application conserve ses tables métier, son utilisateur-projection local si nécessaire, ses organisations, profils, droits et ses propres sessions de présentation ; celles-ci ne sont pas un second service d'identité globale.

**[HISTORIQUE MIS À JOUR]** Monarque Connect demeure un scénario d'étude préalable de compatibilité/migration et n'est pas désigné comme premier pilote réel. La décision initiale de pilote MIC a été remplacée le 18–19/12/2026 : SIPER est premier consommateur réel après qualification G6 centrée SIPER ; MIC vient ensuite. THYSLO n'est pas le pilote initial.

**[PROPOSÉ, direction acceptée]** Un contrat d'intégration commun `issuer + subject → app_local_principal`, un registre de clients par environnement, et une certification technique par profil Web, Android, iOS, desktop, machine-à-machine ; les détails des mécanismes restent à ratifier dans la spécification complète.

**[PROPOSÉ, direction acceptée]** Un environnement de test et des clients de référence synthétiques DOIVENT prouver les parcours d'enregistrement, connexion, SSO, MFA, logout, rotation, revocation, contrôle d'audience et abus **avant** la déclaration de conformité technique de la V1. Le premier produit réel, créé ensuite, ajoutera les preuves d'intégration de terrain, sans remplacer les tests de qualification préalable.

**THYSLO — cas de conception [SOURCE THYSLO, pas validation de production] :** compte adulte/parent authentifié par Monarque Auth ; profils enfants pseudonymisés, autorisation parentale, données pédagogiques et consentements gérés par THYSLO. Aucune création implicite d'un compte global enfant, aucune vérification d'âge présumée à partir d'une session OAuth. Avant données réelles de mineurs, revue des obligations juridiques et protection des enfants ; voir `07_NOUVELLES_APPLICATIONS_ET_PILOTE.md`.
