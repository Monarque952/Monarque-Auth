# G2 — Plan de qualification expérimentale Keycloak SIPER-first

**Statut :** plan de POC G2 ; aucune des preuves décrites ici n'est présumée exécutée. Le G1 SIPER-first est approuvé. G2 reste ouvert jusqu'à revue des résultats et limites ci-dessous.

**Version de départ :** Keycloak 26.8.3, release stable publiée le 15 décembre 2026 et observée sur la page officielle des téléchargements le 19 décembre 2026. Le pipeline enregistre le digest OCI résolu, la version retournée par le serveur et les sommes des artefacts. La présence d'une version corrigée plus récente au lancement impose la mise à jour du candidat et la répétition du protocole avant de figer la décision G2.

**Périmètre de sécurité :** environnement isolé et éphémère de GitHub Actions, PostgreSQL jetable, comptes et données entièrement synthétiques, aucune connexion à SIPER, Monarque Connect, au VPS Hostinger ou à un IdP réel. Les secrets de test sont générés pendant le job, masqués dans les logs et détruits avec le runner. Aucun secret, mot de passe, jeton ou export realm contenant des secrets n'est conservé en artifact.

## But et critères de sortie

Vérifier que la version candidate permet de réaliser les flux SIPER décidés en G1 sans extension propriétaire ni accès direct au schéma interne Keycloak. Les tests positifs et négatifs doivent être reproductibles à partir du commit, de l'image par digest et de la configuration POC. Chaque résultat comprend l'identifiant du test, l'environnement/version, la conclusion, les mesures pertinentes et des logs expurgés.

G2 n'est déclaré qualifié que lorsque les critères bloquants sont `PASS` ou ont une décision explicite de report compatible avec la portée SIPER. Les limites de navigateur, appareil, réseau, HA et infra réelle demeurent `NOT_TESTED` si le POC GitHub ne les représente pas. Le succès du pipeline ne vaut ni approbation de production, ni G5, ni autorisation de déployer ou de commencer le code applicatif.

## Matrice expérimentale

| ID | Scénario | Preuve attendue | État initial |
|---|---|---|---|
| G2-KC-01 | Démarrage de 26.8.3 sur PostgreSQL vide, version serveur, readiness, découverte OIDC, exactitude de `issuer` et JWKS | Run CI, digest image, version/discovery expurgées | PLANNED |
| G2-KC-02 | Login humain Authorization Code + PKCE S256 sur client BFF synthétique | Parcours navigateur sans ROPC ; vérification `state`, `nonce`, code exchange, issuer, audience et signature | PLANNED |
| G2-KC-03 | Refus de redirect URI non enregistrée, PKCE absent/mauvais, state/nonce incohérents, mauvais issuer ou audience | Assertions négatives explicites | PLANNED |
| G2-KC-04 | Sujets pairwise pour deux clients SIPER liés par le même secteur et un secteur séparé | Même `(iss, sub)` pour les clients du secteur commun ; `sub` différent entre secteurs ; changement du secteur traité comme nouvelle liaison | PLANNED |
| G2-KC-05 | Client confidentiel service `client_credentials` | Audience `siper-api`, scope `siper:service`, service subject distinct, absence de sujet humain et de claims RH | PLANNED |
| G2-KC-06 | Grant humain SIPER ajouté puis retiré | Token sans `siper:access` sans grant ; scope disponible après attribution par API supportée ; retrait et borne de validité du jeton ancien mesurés | PLANNED |
| G2-KC-07 | Rotation/révocation du secret client de service | Ancien secret refusé, nouveau accepté ; aucun secret journalisé | PLANNED |
| G2-KC-08 | Logout OIDC et refresh | Session navigateur/IdP terminée conformément au flux testé ; refresh token refusé après logout ; portée exacte des access tokens déjà émis mesurée | PLANNED |
| G2-KC-09 | Rotation JWKS de clés de signature | Nouvelle clé publiée, chevauchement observable, validation des jetons émis avant/après rotation | PLANNED |
| G2-KC-10 | Enrôlement et login passkey/WebAuthn avec authentificateur virtuel | Parcours browser automatisé ou résultat explicite `NOT_TESTED`; la qualification matérielle reste distincte | PLANNED |
| G2-KC-11 | Provisioning et liaison d'identité via Admin REST | Création/recherche/suspension/réactivation via endpoints supportés, mapping propriétaire `(iss, sub)`, sans SQL Keycloak | PLANNED |
| G2-KC-12 | Backup, mise à niveau et rollback par restauration | Snapshot PostgreSQL + realm/config ; upgrade source/candidate ; rollback uniquement après restauration du snapshot compatible ; login et mapping vérifiés après restauration | PLANNED |
| G2-KC-13 | Fédération externe | Hors périmètre initial SIPER ; ne pas la configurer ni la déclarer qualifiée sans décision d'extension | DEFERRED |
| G2-KC-14 | Déploiement réel, HA, comportement sur VPS partagé, charge et compatibilité appareils physiques | Hors environnement du POC ; réservés à G4/G6 avec autorisations et données réelles de l'infrastructure | NOT_TESTED |

## Règles de test

- Ne jamais tester le Resource Owner Password Credentials grant, même comme raccourci de test humain.
- Utiliser un realm et des utilisateurs jetables. Les emails de test utilisent un domaine non livrable et aucun SMTP réel n'est configuré.
- Les clients et secrets sont séparés par rôle ; le client public ne contient aucun secret. Les opérations de provisioning passent par Admin REST d'un opérateur technique de test distinct des clients SIPER.
- Les assertions inspectent seulement les claims nécessaires. Les valeurs des tokens, secrets, codes d'autorisation, cookies, clés privées et mots de passe ne sont jamais écrits dans les artifacts.
- Les mesures de révocation indiquent séparément session IdP, refresh token, access token hors ligne et décisions d'autorisation SIPER. La révocation d'une session ne peut être présentée comme une invalidation instantanée de JWT déjà émis.
- Le test d'upgrade doit utiliser une sauvegarde complète, vérifier la procédure de restauration et ne jamais tenter de démarrer l'ancienne version sur un schéma déjà migré. L'upgrader documenté peut être irréversible sans restauration de la base.

## Sources de version

- [Keycloak downloads](https://www.keycloak.org/downloads)
- [Keycloak 26.8.3 release notes](https://www.keycloak.org/2026/12/keycloak-2683-released)
- [Keycloak 26.8.3 upgrading guide](https://www.keycloak.org/docs/26.8.3/upgrading/)
- [Keycloak protocol mappers — pairwise subject](https://www.keycloak.org/admin-api/protocol-mappers)
- [Keycloak Server Administration Guide — service accounts and passkeys](https://www.keycloak.org/docs/26.8.3/server_admin/)

Les documents d'éditeur décrivent les possibilités ; ils ne remplacent pas les preuves produites par ce POC.
