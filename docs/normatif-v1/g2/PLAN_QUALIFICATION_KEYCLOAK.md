# G2 — Plan de qualification expérimentale Keycloak SIPER-first

**Statut : G2 QUALIFIÉ pour le candidat Keycloak 26.8.3 et le périmètre technique SIPER-first, en CI isolée seulement.** Le run [Keycloak G2 POC #50599822458](https://github.com/jupi-z/Monarque-Auth/actions/runs/50599822458) a passé sur `b239f797b6e4c34077d724b97c354eb0d892c9bc`, y compris KC-15 upgrade et rollback par restauration. G2 n'est ni une qualification Auth G6, ni une autorisation G5, ni une approbation production.

**Version de départ :** Keycloak 26.8.3, release stable publiée le 15 décembre 2026 et observée sur la page officielle des téléchargements le 19 décembre 2026. Le pipeline enregistre le digest OCI résolu, la version retournée par le serveur et les sommes des artefacts. La présence d'une version corrigée plus récente au lancement impose la mise à jour du candidat et la répétition du protocole avant de figer la décision G2.

**Périmètre de sécurité :** environnement isolé et éphémère de GitHub Actions, PostgreSQL jetable, comptes et données entièrement synthétiques, aucune connexion à SIPER, Monarque Connect, au VPS Hostinger ou à un IdP réel. Les secrets de test sont générés pendant le job, masqués dans les logs et détruits avec le runner. Aucun secret, mot de passe, jeton ou export realm contenant des secrets n'est conservé en artifact.

## But et critères de sortie

Vérifier que la version candidate permet de réaliser les flux SIPER décidés en G1 sans extension propriétaire ni accès direct au schéma interne Keycloak. Les tests positifs et négatifs doivent être reproductibles à partir du commit, de l'image par digest et de la configuration POC. Chaque résultat comprend l'identifiant du test, l'environnement/version, la conclusion, les mesures pertinentes et des logs expurgés.

G2 n'est déclaré qualifié que lorsque les critères bloquants sont `PASS` ou ont une décision explicite de report compatible avec la portée SIPER. Les limites de navigateur, appareil, réseau, HA et infra réelle demeurent `NOT_TESTED` si le POC GitHub ne les représente pas. Le succès du pipeline ne vaut ni approbation de production, ni G5, ni autorisation de déployer ou de commencer le code applicatif.

## Matrice expérimentale

| ID | Scénario | Preuve attendue | État initial |
|---|---|---|---|
| G2-KC-01 | Démarrage de 26.8.3 sur PostgreSQL vide, version serveur, readiness, découverte OIDC et JWKS | Version vérifiée via Admin REST ; digest image et découverte OIDC dans le run CI | PASS |
| G2-KC-02 | Login humain Authorization Code + PKCE S256 sur client BFF synthétique | Parcours Chromium sans ROPC ; vérification `state`, `nonce`, code exchange, issuer, audience et signature | PASS |
| G2-KC-03 | Refus de redirect URI non enregistrée, PKCE absent/plain, et rejet par le validateur de token de mauvaises valeurs issuer/audience/nonce | Assertions négatives, avec login browser terminé pour PKCE | PASS |
| G2-KC-04 | Sujets pairwise pour deux clients SIPER liés par le même secteur et un secteur séparé | Même sujet pour les clients de même secteur ; sujet différent pour le client partenaire | PASS |
| G2-KC-05 | Token humain et client confidentiel service `client_credentials` | Signature RS256, issuer, `typ=Bearer`, `azp`, `sub`, audience `siper-api`, scope applicable; aucun sujet humain ni claims RH sur le service token | PASS |
| G2-KC-06 | Grant humain SIPER ajouté puis retiré | `siper:access` et audience SIPER absents sans grant et après retrait; durée du jeton déjà émis mesurée | PASS |
| G2-KC-07 | Rotation du secret client de service | Ancien secret refusé, nouveau accepté, secret incorrect refusé ; aucune valeur journalisée | PASS |
| G2-KC-08 | Logout OIDC et refresh | Refresh token refusé après logout ; durée d'accès résiduelle du JWT notée | PASS |
| G2-KC-09 | Rotation JWKS de clés de signature | Nouveau jeton signé par la nouvelle clé ; ancienne et nouvelle clés publiées ; signatures des deux jetons validées | PASS |
| G2-KC-10 | Enrôlement, login passkey/WebAuthn et step-up ACR SIPER avec authentificateur CTAP2 virtuel | Enrôlement puis nouvel login sans mot de passe dans Chromium ; demande `acr_values=siper-phishing-resistant`, assertion WebAuthn et callback OIDC ; relève `auth_time`, `acr`, `amr`; plateformes physiques restent à qualifier | PASS (virtuel uniquement) |
| G2-KC-11 | Provisioning de compte et suspension/réactivation via Admin REST | Lookup, suspension, refus du login, réactivation ; `(issuer, subject)` observé. Le stockage durable de l'association dans le control plane n'existe pas encore et reste non testé avant G5. | PASS (limite documentée) |
| G2-KC-12 | Backup et restauration isolée de PostgreSQL Keycloak, avec vérification du realm et des identités restaurés | Snapshot temporaire sans artifact permanent, restauration sur base jetable, version, realm, clients et credential passkey vérifiés après redémarrage | PASS |
| G2-KC-13 | Fédération externe | Hors périmètre initial SIPER ; ne pas la configurer ni la déclarer qualifiée sans décision d'extension | DEFERRED |
| G2-KC-14 | Déploiement réel, HA, comportement sur VPS partagé, charge et compatibilité appareils physiques | Hors environnement du POC ; réservés à G4/G6 avec autorisations et données réelles de l'infrastructure | NOT_TESTED |
| G2-KC-15 | Upgrade de Keycloak 26.8.2-3 vers 26.8.3 puis rollback en restaurant la sauvegarde complète prise avant migration; ne jamais redémarrer l'ancienne version sur le schéma migré | CI isolée : realm, clients, utilisateur et passkey présents après upgrade; ancienne version relancée uniquement sur la base pré-upgrade restaurée | PASS — run #50599822458 |

## Règles de test

- Ne jamais tester le Resource Owner Password Credentials grant, même comme raccourci de test humain.
- Utiliser un realm et des utilisateurs jetables. Les emails de test utilisent un domaine non livrable et aucun SMTP réel n'est configuré.
- Les clients et secrets sont séparés par rôle ; le client public ne contient aucun secret. Les opérations de provisioning passent par Admin REST d'un opérateur technique de test distinct des clients SIPER.
- Les assertions inspectent seulement les claims nécessaires. Les valeurs des tokens, secrets, codes d'autorisation, cookies, clés privées et mots de passe ne sont jamais écrits dans les artifacts.
- Les mesures de révocation indiquent séparément session IdP, refresh token, access token hors ligne et décisions d'autorisation SIPER. La révocation d'une session ne peut être présentée comme une invalidation instantanée de JWT déjà émis.
- Le test d'upgrade doit utiliser une sauvegarde complète, vérifier la procédure de restauration et ne jamais tenter de démarrer l'ancienne version sur un schéma déjà migré. L'upgrader documenté peut être irréversible sans restauration de la base.

## Résultats exécutés

Le run [Keycloak G2 POC #50597425693](https://github.com/jupi-z/Monarque-Auth/actions/runs/50597425693) a passé les tests G2-KC-01 à 12 sur le commit `61fc9a988ab46de965c67f6dbc52a1ff5d7ad36c`. Les preuves sont synthétiques et hébergées dans GitHub Actions ; elles ne qualifient ni les appareils physiques, ni le stockage de correspondance du control plane, ni la mise à niveau/rollback, ni l'infrastructure de production.

Le run récent [Keycloak G2 POC #50685716483](https://github.com/jupi-z/Monarque-Auth/actions/runs/50685716483) a passé sur `4a9ad474c5add8ffbfb64d6cec3a974e6697f678`. Le premier revalide les scénarios synthétiques, le flow SIPER dédié et son binding, le callback OIDC du step-up ACR 2, ainsi que l'upgrade/rollback. KC-05 observe explicitement `alg=RS256`, en-tête JWS `typ=JWT` et claim payload `typ=Bearer`, plus `iss`, `azp`, `sub`, `aud=siper-api` et les scopes attendus. Le token de service porte `siper:service` sans sujet humain ni claims RH.

**Profil de type JWT :** le consommateur SIPER actuel valide le claim `typ=Bearer` dans le payload. Le token Keycloak observé a `typ=JWT` dans l'en-tête protégé; il ne satisfait donc pas le profil d'accès JWT RFC 9068, qui exige `at+jwt` ou `application/at+jwt` dans cet en-tête ([RFC 9068 §2.1](https://www.rfc-editor.org/rfc/rfc9068.html#section-2.1)). Ce point est consigné comme écart de profil à arbitrer avant d'appeler le contrat conforme à RFC 9068; le POC ne réécrit pas le contrat SIPER.

KC-10 observe le login passkey virtuel, puis un second parcours avec `acr_values=siper-phishing-resistant` qui déclenche l'assertion WebAuthn et retourne un callback OIDC valide avec `acr=siper-phishing-resistant` et un `auth_time` entier. Le parcours est qualifié pour l'authentificateur CTAP2 virtuel du POC ; les appareils physiques et les propriétés `amr` restent hors de cette preuve.

**Portée ACR step-up :** le flow SIPER dédié, ses sous-flows conditionnels LoA 1/2, le mapping ACR et son binding ont été créés et vérifiés via Admin REST. Le run [#50685716483](https://github.com/jupi-z/Monarque-Auth/actions/runs/50685716483) a également obtenu le callback OIDC de bout en bout après l'assertion WebAuthn et a vérifié `acr=siper-phishing-resistant` et `auth_time`. Cette preuve reste limitée à l'authentificateur CTAP2 virtuel et ne vaut pas qualification d'appareils physiques, de production ou de route métier SIPER. Le type JWT protégé et le claim `typ` du payload sont relevés séparément par KC-05; ne pas confondre ce profil observé avec RFC 9068.

La restauration KC-12 prouve l'état Keycloak sur la même version candidate. KC-15 vérifie séparément une mise à niveau de patch et le rollback par restauration du snapshot antérieur dans un runner jetable. Cela ne prouve pas la migration d'autres versions, une mise à niveau de version mineure/majeure, ni le RPO/RTO d'une infrastructure réelle.

La CI de spécification du même HEAD est verte : [Specification CI #50599822464](https://github.com/jupi-z/Monarque-Auth/actions/runs/50599822464). Les scénarios de compatibilité matériel, de stockage durable `(issuer, subject)` dans le control plane, de fédération réelle, de HA, de VPS partagé et de charge demeurent hors de la preuve G2; leurs limites et leur gate cible sont consignées dans [la décision G2](DECISION_G2_ET_RESTANTS.md).

## Sources de version

- [Keycloak downloads](https://www.keycloak.org/downloads)
- [Keycloak 26.8.3 release notes](https://www.keycloak.org/2026/12/keycloak-2683-released)
- [Keycloak 26.8.3 upgrading guide](https://www.keycloak.org/docs/26.8.3/upgrading/)
- [Keycloak protocol mappers — pairwise subject](https://www.keycloak.org/admin-api/protocol-mappers)
- [Keycloak Server Administration Guide — service accounts and passkeys](https://www.keycloak.org/docs/26.8.3/server_admin/)

### Step-up — preuve du run #50685716483

Le flow a été exercé après enrôlement du compte synthétique : la demande OIDC avec `acr_values=siper-phishing-resistant` a déclenché l'assertion passkey, puis retourné le callback OIDC attendu. Le token d'accès de step-up contient `acr=siper-phishing-resistant` et un `auth_time` entier. La preuve ne couvre que l'authentificateur CTAP2 virtuel du runner Chromium ; elle ne couvre ni les appareils physiques, ni une route métier, ni l'exploitation de production.

Les documents d'éditeur décrivent les possibilités ; ils ne remplacent pas les preuves produites par ce POC.
