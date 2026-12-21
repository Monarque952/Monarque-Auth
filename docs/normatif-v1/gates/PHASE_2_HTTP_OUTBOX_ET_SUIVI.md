# Phase 2 — Contrat HTTP et réconciliation outbox

**Branche :** `monarque/phase-2-http-outbox`  
**Portée :** vérifier les routes Full API par HTTP in-process et activer la réconciliation outbox des événements de cycle de vie applicatif/client.  
**Limites :** les fixtures restent synthétiques ; cette phase ne constitue pas G6, ne déploie pas le VPS et ne valide aucune donnée SIPER réelle.

## Sortie technique

- ajout d'un smoke test HTTP couvrant les 24 opérations protégées du contrat, avec contrôle des scopes, du step-up, de l'idempotence et des réponses attendues ;
- extension de l'adaptateur Keycloak pour créer ou mettre à jour un client public PKCE, appliquer l'audience et le redirect URI, puis l'activer/désactiver de façon idempotente ;
- extension du worker outbox aux événements identité, application et client ;
- activation du client public après succès du provider, suspension des clients lors d'une suspension d'application, retries bornés et dead-letter conservés ;
- refus explicite et sûr des clients confidentiels tant que le secret-store externe approuvé n'est pas branché : aucun secret n'est généré puis perdu ;
- les événements purement locaux (enregistrement/revue/approbation) sont acquittés après commit, tandis que les effets provider restent limités aux événements de provisioning/suspension.

## Preuves

| Contrôle | Résultat |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | PASS — 46 tests |
| Smoke HTTP Full API | PASS — routes protégées exercées sans frontend |
| Keycloak Admin REST client public PKCE | PASS — test synthétique idempotent |
| Worker outbox provisioning client public | PASS — test synthétique avec transition vers `active` |
| Keycloak réel et PostgreSQL réel | CI à exécuter sur le SHA de la PR |
| Parcours humain/M2M SIPER complet | PASS synthétique G6 — CI `50840130303`; G7 réel reste différé |

## Limites résiduelles

Le secret-store OAuth confidentiel est traité par la Phase 3 avec une frontière process-bound remplaçable ; la délivrabilité SMTP, la restauration, la charge, la qualification du parcours SIPER et les essais de panne restent des preuves G4/G6 distinctes. OPS-102 reste une évolution HA recommandée mais ne bloque pas seule le déploiement mono-hôte autorisé ; aucune autre exigence de sécurité ou d'exploitation n'est levée par cette phase.
