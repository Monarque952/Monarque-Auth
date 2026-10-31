# 04 — Étude préalable d'intégration Monarque Connect

**Statut :** analyse initiale de fichiers GitHub, **aucun changement demandé ni appliqué**.  
**Dépôt :** https://github.com/jupi-z/Monarque-Connect  
**Révision consultée :** branche `main` pendant la présente analyse (commit le plus récent listé `a701c688f6694429ab57fcd68268494fbf186570`).  
**Limite :** lecture sélective de fichiers ; pas de suite de tests exécutée localement, pas d'audit exhaustif.

## A. Éléments existants confirmés par le code lu

| Zone | Preuve dans le dépôt | Incidence |
|---|---|---|
| Auth REST locale | `src/auth/auth.controller.ts` : `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/password/change`, `GET /auth/me` | Ne pas supprimer ces contrats sans versionnement et plan de migration des clients. |
| Identité actuelle | `src/auth/auth.service.ts` : ID utilisateur UUID, email normalisé, connexion email/mot de passe ; création session | Prévoir un mapping vers la future identité globale. |
| Signatures | `src/auth/token.service.ts` : JWT RS256 signé localement, `sub` = user ID local, `sid`, `jti`, issuer/audience configurés | `sub` actuel NE DOIT PAS être présumé égal au futur `sub` OIDC. |
| Contrôle session | `src/auth/auth.guard.ts` : signature puis vérification de session active dans PostgreSQL | Préserver l'effet immédiat de révocation et suspension ; ne pas régresser vers une simple vérification JWT sans contrôle adapté. |
| Refresh | `src/auth/auth.service.ts` : refresh opaque haché, rotation, famille invalidée sur replay | La migration doit planifier la fin des refresh locaux sans perdre la sécurité anti-replay. |
| Organismes métier | `Docs/54_PHASE1_IDENTITY_TENANCY_EXECUTION_SPEC.md` et `Docs/09_TENANCY_ISOLATION.md` | Conserver organisations, établissements, memberships, scopes et entitlements dans Monarque Connect. |
| Isolation métier | `Docs/superpowers/specs/2026-10-08-phase-1-identity-tenancy-design.md` | Résolution serveur membership → org → rôle → scope → capability ; négation par défaut. |
| Traçabilité | `Docs/27_REQUIREMENTS_TRACEABILITY.md` | Lier changement de fournisseur d'identité aux tests d'isolation et au contrat OpenAPI existants. |

**Point critique :** le backend actuel n'est pas seulement un consommateur de jetons externes ; il **émet lui-même** les jetons, gère les sessions et associe leur `sub` au `user.id` métier. La transformation est donc une migration de frontière de confiance, pas un simple changement d'URL de connexion.

## B. Décision architecturale à proposer

L'authentification des personnes devient **progressivement** la responsabilité de Monarque Auth, tandis que Monarque Connect conserve sa source de vérité métier : ses `users` comme projection locale, ses organisations, établissements, memberships, rôles, quotas, entitlements et événements métiers.

### Liaison d'identité (modèle proposé)

- Introduire conceptuellement une association unique entre un utilisateur local et une identité externe, représentée par `(issuer, subject)` et un statut de liaison.
- Ne pas réutiliser `email` comme clé primaire de fusion : emails modifiables, non vérifiés chez certains fournisseurs, collisions possibles.
- Conserver l'ID utilisateur local et les clés étrangères existantes ; aucune cascade de remplacement des IDs métier.
- Documenter la contrainte d'unicité applicable au couple `(issuer, subject)` dans l'application ; autoriser différentes identités externes par compte seulement selon politique de liaison explicite.
- Si Monarque Auth présente un ID interne global différent du sujet pairwise, ne communiquer que l'identifiant autorisé pour ce client et conserver le mapping dans le domaine propriétaire.

## C. Approches de transition à comparer (aucune n'est retenue)

**Option A — Bascule client OIDC contrôlée :** Monarque Connect cesse progressivement de délivrer des sessions initiales ; son API accepte les jetons OIDC de Monarque Auth. Demande l'inventaire de tous ses clients, le déploiement coordonné et une procédure de retour arrière.

**Option B — Coexistence bornée de deux émetteurs :** sur une période définie, acceptation conditionnelle des sessions locales et OIDC pour ressources identifiées, avec audiences et contrôles séparés. Risques accrus de confusion d'émetteur, durée de transition obligatoire et logs renforcés.

**Option C — Passerelle de transition :** échange ou session interne dérivée après authentification OIDC, avec règles explicites de validation, liaison, TTL et révocation. Risque de recréer un second moteur de session ; à justifier par une contrainte vérifiée.

**Interdiction proposée :** ne jamais accepter indistinctement tous les JWT signés par n'importe lequel des deux émetteurs ni utiliser l'email pour auto-provisionner des permissions métier.

## D. Étapes de l'étude, sans implémentation

1. Inventorier intégralement tous les consommateurs des endpoints `/auth/*`, leurs plateformes et versions déployées.
2. Inventorier les claims JWT, variables d'issuer/audience, règles de validation, `AuthPrincipal` et points de contrôle session.
3. Cartographier les entités locales `users`, `memberships`, invitations, organisations, établissements et traces référentielles.
4. Décider comment identifier de façon sûre chaque compte existant et comment traiter les homonymes / doublons / comptes orphelins.
5. Décrire parcours Web, native, M2M et cas d'invitation sans perdre la logique des scopes d'établissement.
6. Définir les périodes de coexistence et les scénarios de rollback (sessions émises avant bascule, mots de passe, passkeys, invitations).
7. Définir les règles d'invalidation lors d'une suspension globale, d'un changement de membership et d'une révocation locale.
8. Établir les contrats OpenAPI cibles et la compatibilité ascendante, puis faire approuver les ADR.

## E. Matrice de tests à faire figurer dans le cahier

| Référence | Scénario à prouver |
|---|---|
| MC-TEST-01 | Compte local existant lié à identité globale sans changement de `user.id`, organisations ou factures. |
| MC-TEST-02 | Deux comptes portant la même adresse déclarée par des sources différentes ne sont pas fusionnés silencieusement. |
| MC-TEST-03 | JWT avec mauvais `iss`, `aud`, algorithme, expiration ou signature refusé. |
| MC-TEST-04 | Un compte global authentifié mais non membre d'une organisation ne peut lire aucune donnée de cette organisation. |
| MC-TEST-05 | Contrôle cross-tenant et cross-establishment reste négatif après migration IAM. |
| MC-TEST-06 | Suspension locale de membership ne provoque pas par défaut la suspension du compte global. |
| MC-TEST-07 | Révocation globale bloque selon le contrat de délai accepté tous les parcours sensibles. |
| MC-TEST-08 | Ancien client non migré : comportement de compatibilité explicitement défini, sans contournement de sécurité. |
| MC-TEST-09 | Invitation entreprise/établissement ne peut être utilisée pour s'auto-attribuer un autre scope. |
| MC-TEST-10 | Rollback opérationnel et réconciliation des sessions / mappings sans données métier perdues. |

## F. Blocage à lever avant développement

Le contrat exact `external_subject → local_user` et la stratégie **sessions/token issuer** sont des décisions bloquantes. Les résoudre par le code sans ADR serait dangereux. Le pilote Monarque Connect n'est validé qu'en tant qu'objet **d'étude** ; sa sélection comme première application effectivement migrée nécessitera une validation séparée.

## G. Clarification du programme d'intégration — V0.3

La **première étude de migration** reste centrée sur Monarque Connect, car ses contrats locaux JWT / session / tenancy en font un cas utile de rétrocompatibilité. En revanche, **le premier pilote réel G7 d'intégration Monarque Auth** est désormais **MonarQue Investment Circle**, projet greenfield déjà documenté dont l'intégration réelle se déroulera après qualification G6 de Monarque Auth. La règle historique imposant une création du projet après Auth V1 est remplacée par `docs/11_AMENDEMENT_G7_PILOTE_MIC.md`. Monarque Connect n'est pas migré par cette décision. L'étude Monarque Connect peut se poursuivre sans modifier ou déployer Monarque Connect ; une éventuelle migration de ce dernier constituera une décision et une étape distinctes.