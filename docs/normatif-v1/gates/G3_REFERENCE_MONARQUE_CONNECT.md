# G3 — Référence Monarque Connect et transition documentaire

**État : étude documentaire G3 accomplie pour le périmètre connu; aucun feu vert de migration.** Inspection sans modification, le 20 décembre 2026. L'inventaire ne prouve pas l'exhaustivité des clients historiques/de tiers.

## Révision effectivement observée

Le checkout local de `D:\Mes Projets\Projets Web\Monarque-Connect` était à `9dd5f218ce837107ff48bfb6cb2597a4dc5d28c5`, branche `monarque/phase10a-intelligence-spec`. `git status` affichait des éléments non suivis `.worktrees/` et `tests/ai-contracts/`. Pour fixer la référence, l'API GitHub et une copie temporaire en lecture seule ont confirmé `Monarque-Connect/main` au SHA `144bf938e9cf49c0c50e6be10d015f5b47dd3e90`. Le frontend connu est `Monarque-Connect-Frontend/main` au SHA `b838f574116181f73a879ce62bc13a01d315f85a`. Aucun fichier d'un dépôt produit n'a été modifié.

## Contrats et contrôles observés dans le code suivi

| Sujet | Observation | Conséquence pour une transition future |
|---|---|---|
| Endpoints locaux | `POST /auth/register`, `/login`, `/refresh`, `/logout`, `/password/change`; `GET /auth/me` (`src/auth/auth.controller.ts`). | Recenser chaque consommateur et sa version avant toute dépréciation. |
| Identifiant du token | `sub` est l'UUID local `user.id`; `sid` et `jti` sont émis dans des JWT RS256 (`src/auth/token.service.ts`). | Ne jamais assimiler ce `sub` au futur sujet OIDC pairwise. Préserver le mapping métier local. |
| Validation et révocation | Validation RS256, `iss`, `aud`, session active en base et utilisateur `ACTIVE` à chaque garde (`src/auth/auth.guard.ts`). | Un futur validateur OIDC doit préserver les contrôles de révocation compatibles avec le délai d'accès documenté. |
| Refresh | Jeton opaque stocké sous forme hachée, rotation, famille révoquée sur rejeu (`src/auth/auth.service.ts`). | Documenter une transition et un rollback qui ne réintroduisent pas de session faible. |
| Permissions métier | membership, organisation, entitlement, rôle et scope d'établissement restent évalués côté serveur; refus par défaut (`Docs/02`, `Docs/07`, `Docs/09`). | Monarque Auth fournit identité/grant global; Monarque Connect conserve les autorisations métier et l'isolation tenant. |

Le frontend connu conserve des routes BFF `/api/auth/login`, `/refresh`, `/logout`, `/session`: elles relaient les appels vers le Core, protègent les échanges par contrôle same-origin et placent access/refresh tokens dans des cookies `HttpOnly`, `SameSite=Lax` (cookies `Secure` en production) (`src/app/api/auth/*`, `src/lib/server/core-api.ts`). Il n'y a pas de consommation directe OIDC observée dans ces routes. Des conteneurs Monarque Connect étaient actifs sur le VPS le 20/12/2026, mais leur SHA applicatif/client n'a pas été établi à partir de l'inventaire hôte.

Ces observations recoupent l'étude existante dans [`docs/04_INTEGRATION_MONARQUE_CONNECT.md`](../../04_INTEGRATION_MONARQUE_CONNECT.md). La stratégie de liaison `(issuer, subject)`, les options de coexistence et les tests MC-TEST-01–10 y sont documentés comme propositions, sans option retenue.

## Conditions avant toute migration future (hors G3 SIPER-first)

1. Inventorier les autres consommateurs réels de `/auth/*`, leurs plateformes, versions et déploiements; le frontend ci-dessus est seulement le client connu.
2. Obtenir une décision ADR de migration (liaison de comptes, sessions/token issuer, coexistence/rollback) et les autorisations applicables. Les options A/B/C de `docs/04_INTEGRATION_MONARQUE_CONNECT.md` restent sans choix.

**Conclusion G3 :** la baseline et les contrats d'auth existants, plus le BFF connu, sont documentés sur des SHAs `main` stables; une stratégie sûre est de garder Monarque Connect inchangé pendant Auth SIPER-first et de ne proposer une transition qu'après G6, avec ADR dédiée, inventaire exhaustif et tests/rollback. L'option technique de migration reste non décidée. L'étude G3 ne valide aucune intégration réelle et les dépôts Monarque Connect/Frontend demeurent inchangés.
