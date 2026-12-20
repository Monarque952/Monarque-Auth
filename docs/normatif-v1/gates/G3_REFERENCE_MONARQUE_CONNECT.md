# G3 — Référence Monarque Connect et transition documentaire

**État : PARTIEL, audit des contrats confirmé; inventaire consommateurs incomplet.** Inspection sans modification, le 20 décembre 2026. Aucune migration ni intégration n'est autorisée par cette étude.

## Révision effectivement observée

Le checkout local de `D:\Mes Projets\Projets Web\Monarque-Connect` était à `9dd5f218ce837107ff48bfb6cb2597a4dc5d28c5`, branche `monarque/phase10a-intelligence-spec`. `git status` affichait des éléments non suivis `.worktrees/` et `tests/ai-contracts/`. Pour lever le doute sur la référence, l'API GitHub a confirmé la branche `main` au SHA `144bf938e9cf49c0c50e6be10d015f5b47dd3e90`; les blobs des quatre fichiers d'authentification cités plus bas ont été lus sur cette référence. Aucun fichier du dépôt utilisateur n'a été modifié. Une copie temporaire de lecture a présenté un conflit de casse Windows dans deux noms de templates GitHub, sans rapport avec `src/auth/`.

## Contrats et contrôles observés dans le code suivi

| Sujet | Observation | Conséquence pour une transition future |
|---|---|---|
| Endpoints locaux | `POST /auth/register`, `/login`, `/refresh`, `/logout`, `/password/change`; `GET /auth/me` (`src/auth/auth.controller.ts`). | Recenser chaque consommateur et sa version avant toute dépréciation. |
| Identifiant du token | `sub` est l'UUID local `user.id`; `sid` et `jti` sont émis dans des JWT RS256 (`src/auth/token.service.ts`). | Ne jamais assimiler ce `sub` au futur sujet OIDC pairwise. Préserver le mapping métier local. |
| Validation et révocation | Validation RS256, `iss`, `aud`, session active en base et utilisateur `ACTIVE` à chaque garde (`src/auth/auth.guard.ts`). | Un futur validateur OIDC doit préserver les contrôles de révocation compatibles avec le délai d'accès documenté. |
| Refresh | Jeton opaque stocké sous forme hachée, rotation, famille révoquée sur rejeu (`src/auth/auth.service.ts`). | Documenter une transition et un rollback qui ne réintroduisent pas de session faible. |
| Permissions métier | membership, organisation, entitlement, rôle et scope d'établissement restent évalués côté serveur; refus par défaut (`Docs/02`, `Docs/07`, `Docs/09`). | Monarque Auth fournit identité/grant global; Monarque Connect conserve les autorisations métier et l'isolation tenant. |

Ces observations recoupent l'étude existante dans [`docs/04_INTEGRATION_MONARQUE_CONNECT.md`](../../04_INTEGRATION_MONARQUE_CONNECT.md). La stratégie de liaison `(issuer, subject)`, les options de coexistence et les tests MC-TEST-01–10 y sont documentés comme propositions, sans option retenue.

## Conditions G3 restant à lever

1. Inventorier les consommateurs réels de `/auth/*`, leurs plateformes et versions, ainsi que les claims et politiques issuer/audience; le seul dépôt Connect ne fournit pas cet inventaire.
2. Obtenir les décisions ADR sur liaison de comptes et stratégie de sessions/token issuer avant toute migration.

**Conclusion :** l'étude confirme la frontière de confiance sur une référence `main` stable et les risques centraux. G3 reste partiel tant que les consommateurs et versions déployées ne sont pas inventoriés. Le dépôt Monarque Connect demeure inchangé.
