# Phase 3 — Secret boundary et provider live

**Branche :** `monarque/phase-3-live-provider-secrets`  
**Portée :** rendre le provisioning des clients confidentiels réconciliable depuis une frontière de secrets externe et qualifier l'adaptateur Keycloak sur un provider éphémère réel.  
**Limites :** données synthétiques uniquement ; cette phase ne constitue pas G6 et ne déploie pas le VPS.

## Sortie technique

- ajout d'un `OAuthClientSecretStore` process-bound, alimenté par injection d'environnement (`OAUTH_CLIENT_SECRETS_JSON`) et remplaçable par un secret manager ;
- les références de secrets restent dans la base, jamais la valeur du secret ;
- le worker outbox transmet un secret confidentiel uniquement au provider et refuse fail-closed toute référence absente ou invalide ;
- `KeycloakAdminClient` sait créer/mettre à jour les clients publics PKCE et confidentiels `client_credentials`, activer/désactiver leurs comptes et configurer leur audience ;
- les scopes SIPER (`siper:access`, `siper:service`) restent des scopes Keycloak pré-provisionnés de l'environnement, jamais créés implicitement par une requête métier ;
- le test d'intégration Keycloak éphémère couvre la création, la mise à jour idempotente, l'activation/désactivation d'un client public et la création d'un client service confidentiel synthétique.

## Preuves

| Contrôle | Résultat |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | PASS — 50 tests |
| Secret-store absent/malformé | PASS — refus fail-closed |
| Worker public + service confidentiel | PASS — fixtures synthétiques |
| Keycloak Admin REST provider éphémère | à confirmer par CI sur le SHA de la PR |
| Émission/validation réelle de tokens SIPER | PASS synthétique G6 — CI `50840130303`; G7 réel reste différé |

## Limites résiduelles

L'injection JSON est une frontière de développement/CI ; en production elle doit être remplacée par le gestionnaire de secrets approuvé et une rotation mesurée. Les scopes Keycloak doivent être pré-provisionnés et vérifiés dans le runbook. G4 (SMTP, sauvegarde/restauration, charge, exploitation) et G6 (OIDC humain, client_credentials, révocation, parcours SIPER complet) restent obligatoires avant le Go production. OPS-102 demeure une évolution HA recommandée, non un veto autonome.
