# 07 — Intégration native des nouvelles applications et premier pilote post-V1

**Version :** 0.3 — 18/10/2026
**Statut :** décisions stratégiques validées ; détails techniques à approuver dans le cahier normatif.
**Objet :** assurer l'intégration à Monarque Auth dès la conception des futurs produits, et distinguer la qualification intrinsèque de la V1 du pilote applicatif ultérieur.

## A. Décisions confirmées

- **GF-DEC-01 [VALIDÉ] :** les nouvelles applications nécessitant une identité s'intègrent nativement à Monarque Auth. Elles ne développent pas leur propre moteur de mots de passe ni de SSO global.
- **GF-DEC-02 [VALIDÉ] :** toute application reste propriétaire de son domaine métier, notamment organisations, droits fins et profils contextuels.
- **GF-DEC-03 [HISTORIQUE, PRIORITÉ REMPLACÉE] :** l'amendement du 31/10/2026 avait désigné MIC comme premier pilote G7. Les décisions 17–18 du 18–19/12/2026 désignent désormais SIPER comme premier consommateur réel après G6 et bornent la première livraison Auth à SIPER. MIC vient après validation du parcours SIPER.
- **GF-DEC-04 [VALIDÉ] :** Monarque Connect demeure le premier cas d'étude de compatibilité/migration, **pas** le pilote réel imposé.
- **GF-DEC-05 [VALIDÉ] :** THYSLO est un cas concret de conception future, mais ne devient pas de facto le pilote choisi.

## B. Contrat d'intégration commun proposé

1. **Identité :** le fournisseur Monarque Auth authentifie l'utilisateur humain et émet un sujet OIDC propre à l'intégration. Le consommateur fait la liaison `(issuer, subject) → app_user_id` sous des règles d'unicité et de vérification.
2. **Client :** chaque application possède une configuration OAuth/OIDC enregistrée, approuvée et isolée par environnement ; redirect URIs, flux, scopes, audiences et consentements sont explicites.
3. **Web / Next.js :** utiliser Authorization Code avec PKCE et serveur contrôlé/BFF lorsque approprié ; session navigateur protégée contre le vol et la fixation.
4. **Android/iOS natif :** clients publics, navigateur système/externe et Authorization Code + PKCE, redirection sécurisée ; ne jamais embarquer de secret permanent comme preuve de confiance.
5. **Desktop :** suivre le profil d'application native avec external user-agent / PKCE et politique de stockage protégé des jetons.
6. **Backend / Flask / FastAPI / NestJS :** vérifier la signature et la chaîne de confiance, `iss`, `aud`, expiration et droits ; ne jamais déduire les droits métier de l'email ou de la présence d'un ID Token.
7. **Machine-à-machine :** `client_credentials` et identité de service, sans créer de compte utilisateur humain fictif.
8. **Autorisation :** après authentification, vérifier les permissions métier dans l'application et refuser par défaut, y compris pour tous les identifiants d'organisation et de ressource fournis par le client.
9. **Sessions :** définir les garanties de déconnexion, révocation et dégradation en cas d'indisponibilité du fournisseur ; aucune garantie implicite d'accès hors ligne illimité.
10. **Évolution :** contrats documentés, clients de référence, erreurs normalisées, versionnement et compatibilité ascendante.

Les clauses ci-dessus sont des **propositions techniques acceptées en direction de conception**, pas des implémentations testées ni des paramètres définitifs (TTL, RTO/RPO, mécanisme Keycloak, etc.).

## C. THYSLO — cas représentatif de produit neuf

**État vérifié par la documentation GitHub :** phase 0 / API de démonstration ; Android Kotlin/Compose et Web Next.js non initialisés ; FastAPI envisagé et partiellement préparé. Voir `06_SOURCES.md`.

**Frontière recommandée :**

- **Monarque Auth :** identité de connexion du parent/adulte, facteurs, sessions centrales, MFA, assurance de la connexion.
- **THYSLO :** profils d'enfants **pseudonymisés**, relation parent/profil, preuve de consentement, droits sur ressources pédagogiques, progressions, contenus et suppression des données enfant.
- **Ne pas déduire** automatiquement l'âge ou la qualité de parent du seul fait qu'une personne s'est authentifiée chez Monarque Auth.
- **Ne pas** transférer les données propres à un enfant (identité, progression, fichiers) dans les claims OIDC globaux ni vers des applications tierces par défaut.
- **Avant tout usage réel avec mineurs :** vérifier les obligations de consentement, sécurité, minimisation, suppression et données transfrontières avec conseil compétent ; exiger tests d'accès non autorisé à un autre profil et retrait de consentement. Pas de conclusion juridique présumée.

Exemple de liaison conceptuelle : `monarque_subject → thyslo_adult_user → thyslo_child_profile`. Les tables exactes seront spécifiées dans THYSLO, non dans le moteur IAM.

## D. Définir la V1 sans retarder les tests au projet futur

**Deux jalons distincts DOIVENT être formalisés :**

**G6 — Livraison Monarque Auth centrée SIPER qualifiée techniquement AVANT le premier pilote réel :**
- Tests de protocoles OIDC/OAuth, découverte, clés, audiences, PKCE, protection des flux et erreurs.
- Clients de référence et harnais E2E pour les catégories d'intégration promises ; parcours inscription email vérifié, login, SSO compatible, récupération, passkeys, MFA, fédération et M2M selon périmètre V1 approuvé.
- Tests d'abus, non-escalade, isolation des applications et partenaires, sessions, révocation, résistance aux pannes, sauvegarde et restauration.
- Tests de fonctionnement de la console, contrôle des droits administratifs, audit, démarrage à partir d'une infrastructure vierge et rollback.
- Tests sur un environnement de préproduction avec identités fictives ; preuves CI et rapports de sécurité ; aucune ouverture avec données réelles sans gouvernance complémentaire.

**G7 — Pilote réel MonarQue Investment Circle APRÈS G6 :**
- Utiliser **MonarQue Investment Circle**, projet greenfield déjà choisi, sans module de collecte ni profil enfant ; le dépôt peut précéder Auth V1, mais la qualification G6 doit être prouvée avant pilote réel.
- Enregistrer le client et configurer le flux standard, sans réimplémenter les credentials ni le serveur d'authentification.
- Tester création de compte, SSO multi-app compatibles, logout local/global, refus d'accès non accordé, suspension et audit.
- Vérifier le déploiement, l'observabilité, la documentation d'intégration, les mises à jour et les performances observées.
- Faire approuver les résultats et ajuster le kit d'intégration avant de généraliser aux autres projets.

**Important :** attendre le futur produit pour découvrir des défaillances critiques de Monarque Auth serait contraire aux exigences de sécurité et de fiabilité confirmées.

## E. Tests de conformité greenfield

| ID | Scénario attendu | Résultat vérifiable |
|---|---|---|
| GF-TEST-01 | Application Web autorisée avec nouveau compte email vérifié | Login, profil lié et autorisations limitées au client |
| GF-TEST-02 | Client Android/desktop avec PKCE et navigateur externe | Code non substituable et jetons valides pour bonne audience |
| GF-TEST-03 | API FastAPI / Flask refuse ID Token ou Access Token hors cible | `iss`/`aud`/exp/signature et règles d'usage vérifiés |
| GF-TEST-04 | Service M2M sans utilisateur humain | Permissions du service bornées et auditées |
| GF-TEST-05 | Même personne sur deux applications | Sujet lié sans partage automatique de permissions ni données métier |
| GF-TEST-06 | Révocation d'accès à une seule application | Accès retiré localement, autres applications inchangées sauf politique globale explicite |
| GF-TEST-07 | Suspension globale et session déjà émise | Comportement conforme à la borne de révocation écrite et testée |
| GF-TEST-08 | Compte adulte THYSLO avec deux profils enfants fictifs | Parent autorisé uniquement sur ses profils, preuve d'autorisation serveur |
| GF-TEST-09 | Retrait de consentement et effacement THYSLO | Données applicatives purgées selon politique, identité globale préservée si approprié |
| GF-TEST-10 | Fournisseur IAM indisponible | Échecs contrôlés, aucune escalade et comportement de reprise documenté |

## F. Décisions ouvertes

- **OPEN-GF-01 : RÉSOLU le 31/10/2026** — pilote G7 = MonarQue Investment Circle après G6, voir amendement 11.
- **OPEN-GF-02 :** périmètre exact de la conformité V1 par plateforme (applications de référence, SDK/kit, certification).
- **OPEN-GF-03 :** source de vérité de l'identifiant durable et politique des sujets pairwise.
- **OPEN-GF-04 :** politique de durée, révocation et sessions locales/natives.
- **OPEN-GF-05 :** consentement, représentation parentale et exigences réglementaires pour les enfants de THYSLO ; à résoudre dans la gouvernance THYSLO avant données réelles.

**Aucun changement de code ni de configuration GitHub n'est impliqué par ce document.**

## G. Référence v0.4

Le contrat technique contraignant des nouveaux clients est arrêté dans `08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` : Authorization Code + PKCE, clients distincts par application/environnement, profils Web BFF et clients natifs, sujets `(issuer,sub)` et politique d'accès. Les jeux de tests et preuves sont dans `09_CRITERES_DE_QUALIFICATION_V1.md`. Les questions anciennes de la section F sont des éléments historiques ; les valeurs sont maintenant décidées ou qualifiées de prérequis factuels.

## H. Contrat inter-dépôts 31 octobre 2026

- `jupi-z/MonarQue-Investment-Circle-` : API métier Axum Rust autonome sans UI, Web Leptos BFF distinct; Auth consommé par OIDC, pas de moteur credential local.
- `jupi-z/Monarque-Auth` : moteur Keycloak et control plane, identités globales, email vérifié, passkeys/MFA et SSO; aucune permission document/projet MIC.
- La liaison `(issuer,subject)` → identifiant MIC est effectuée après invitation valide et vérification; l'email n'est pas un identifiant immuable.
- Le contrat MIC reste une référence d'intégration ultérieure ; le pilote **G7** initial est SIPER selon `docs/17` et `docs/18`, et non un substitut aux clients de référence de qualification **G6**.
- L'ancienne condition chronologique « application créée après V1 Auth » est remplacée explicitement par `docs/11_AMENDEMENT_G7_PILOTE_MIC.md`.
