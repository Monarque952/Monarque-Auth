# Phase 1 — Implémentation Full API SIPER-first

**Branche :** `monarque/phase-1-full-api`  
**Portée :** combler les opérations Full API manquantes dans le control plane NestJS, avec données synthétiques uniquement.  
**Limites :** cette phase ne qualifie pas G6, ne déploie pas le VPS et n'autorise aucun trafic ou compte SIPER réel.

## Sortie technique

Les sept opérations manquantes de la baseline Phase 0 sont maintenant implémentées :

- `POST /identities` : provisionnement Keycloak, vérification e-mail, liaison `(issuer, subject)`, opération/audit/outbox et idempotence ;
- `POST /applications/{applicationId}/activate` : activation seulement après présence d'un client OAuth actif ;
- `POST /applications/{applicationId}/clients` : enregistrement d'un client SIPER humain ou service avec validation stricte des types, audiences, redirections et scopes ;
- `PATCH /clients/{clientRegistrationId}` : révision conditionnelle par `If-Match`, retour en revue et révision monotone ;
- `POST /clients/{clientRegistrationId}/approve` ;
- `POST /clients/{clientRegistrationId}/activate` ;
- `POST /clients/{clientRegistrationId}/suspend`.

Toutes les mutations exigent le scope critique et le step-up déclarés par le contrat, valident `Idempotency-Key` et `X-Correlation-ID`, et écrivent l'état, l'opération, l'audit et l'événement outbox dans une transaction. Aucun secret OAuth n'est stocké ; les clients confidentiels ne portent qu'une référence externe temporaire de secret.

## Couverture du contrat

La couverture de présence passe de **19/26 (73,1 %) à 26/26 (100 %)** des opérations OpenAPI candidates. Cela mesure l'exposition et la logique locale des routes, pas leur qualification HTTP complète ni la preuve G6.

| Contrôle | Preuve locale | Statut |
|---|---|---|
| TypeScript / build | `npm run typecheck`, `npm run build` | PASS |
| Tests control plane | `npm test` — 42 tests passants | PASS |
| Validation négative des nouvelles mutations | tests service Phase 1 | PASS |
| HTTP avec tokens Keycloak synthétiques | workflow CI/G6 à produire | OUVERT |
| Worker outbox pour les nouveaux événements client/application | événements persistants, handlers à qualifier | OUVERT |
| Parcours réel SIPER | interdit avant G6 et autorisations dédiées | NON EXÉCUTÉ |

## Conditions de suite

La Phase 1 ne change pas les décisions de gate : G5 reste limité au développement/CI synthétique, OPS-102 reste une évolution HA recommandée mais non bloquante à elle seule, et G6 reste obligatoire avant le premier consommateur SIPER réel. La prochaine sortie doit ajouter les preuves HTTP end-to-end, traiter les événements outbox client/application, puis alimenter la matrice G6 sans déclarer de support production sur la seule base du build.
