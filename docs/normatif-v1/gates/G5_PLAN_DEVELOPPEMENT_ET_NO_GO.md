# G5 — Plan de livraison SIPER-first et décision de gate

**Revue : 20 décembre 2026.** **État de décision : NO-GO technique recommandé; aucune autorisation de code applicatif enregistrée.** Ce document prépare le passage éventuel; il ne vaut pas acceptation propriétaire de risques ni signature de décision positive.

## État des prérequis

| Gate | État | Pièce de preuve |
|---|---|---|
| G0 | PASS — cohérence documentaire réconciliée | README, docs 09/16 et index normatif synchronisés sur l'état observé |
| G1 | APPROUVÉ — SIPER-first | Décision propriétaire du 19/12/2026; contrats OpenAPI/SQL candidats approuvés comme conception |
| G2 | PASS — qualification technique limitée Keycloak 26.8.3 | CI #50599822458 et Specification CI #50599822464 sur `b239f797b6e4c34077d724b97c354eb0d892c9bc` |
| G3 | PASS — étude documentaire Connect connue | `G3_REFERENCE_MONARQUE_CONNECT.md`; pas de migration et inventaire futur exigé avant toute transition |
| G4 | BLOQUÉ | `G4_REGISTRE_PREUVES_ET_BLOCAGES.md`: capacité passée de 89 % à 67 % après suppression du cache BuildKit inutilisé; DNS Auth absent, hôte unique, restauration hPanel estimée à 2 h 46, coût complet/juridiction/restauration applicative non démontrés |
| G5 | NON AUTORISÉ à ce jour | Condition G4 et acceptation de la matrice résiduelle manquantes |

Le propriétaire a autorisé la préparation G2–G5 et le travail documentaire. Cette instruction ne change pas OPS-102, n'accepte pas implicitement le risque OPS-103, et ne remplace pas les preuves G4 exigées avant le feu vert de code.

## Plan de développement à exécuter après un G5 Go

Le plan garde Monarque Auth seul en chantier et limite le produit à SIPER-first. Les étapes sont séquentielles, chacune fusionnée après CI et preuve de sortie.

1. **Base applicative et sécurité** — NestJS/TypeScript modulaire, migrations PostgreSQL séparées, configuration/health/readiness, validation, erreurs, audit et outbox; aucun secret en dépôt.
2. **Intégration Keycloak** — configuration reproductible versionnée, client Admin REST à privilèges minimaux, OIDC discovery/JWKS, Email vérifié, Authorization Code + PKCE S256, client_credentials SIPER, rotation et mapping d'audiences/scopes.
3. **Identité et grants** — UUID Monarque distinct; table unique `(issuer, subject)`, onboarding/suspension/récupération, approbation SIPER, refus par défaut; aucune liaison par email ni droit métier RH dans Auth.
4. **Full API headless** — opérations de gouvernance protégées/mfa/auditées et testées en HTTP sans Next.js; console éventuelle uniquement cliente.
5. **Sécurité, reprise et compatibilité** — tests cross-client/tenant, replay, mauvaise audience/issuer, retrait grant, révocation, indisponibilité Keycloak, sauvegarde/restauration et rollback des migrations, SBOM/secrets/SAST et documentation d'exploitation.
6. **G6 indépendant** — client OIDC BFF de référence et client M2M SIPER synthétiques, parcours complet selon `docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md`, mesures et matrice de preuves versionnées. Aucun endpoint réel SIPER ni donnée réelle avant G6 et autorisations distinctes.

Les lots de code doivent avoir un périmètre d'exigences traçable, une API/contrat, tests nominaux et négatifs, preuve CI sur le SHA proposé, migration/rollback documenté et critères d'acceptation. Aucun MIC, migration Monarque Connect, déploiement sur le VPS partagé ou intégration réelle SIPER n'est inclus.

## Conditions de réouverture de G5

- G4 clôturé avec mesures par service, marge disque/mémoire et absence d'impact aux workloads existants; DNS/TLS de `auth.monarquegrp.com` configuré et vérifié; mail transactionnel et politique DMARC décidés/testés; budget factuel attesté.
- Copie de sauvegarde et restauration applicative Auth représentative mesurées; écart RTO 60 min résolu ou dérogation interne spécifique, datée et explicitement acceptée; OPS-102 non satisfait reste affiché jusqu'à HA démontrée.
- Juridiction, rôles de traitement, rétention et exposition des données RH acceptés avant toute donnée réelle; modèle de menace/runbooks/rotation de secrets revus.
- Version Keycloak corrigée revérifiée; décision de portée physique écrite; mapping durable et compatibilité G6 traçables dans les contrats et tests.
- Matrice de risques résiduelle acceptée explicitement par le propriétaire puis G5 `APPROVED` consigné avant le premier code applicatif.

**Décision actuelle :** suivre NO-GO. L'implémentation ne commence pas sur la base des seuls contrats G1 ou de la carte blanche de cadrage. Le plan ci-dessus est prêt à être repris dès que les conditions documentées sont satisfaites et que G5 reçoit l'approbation exigée.
