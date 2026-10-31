# Annexe A — Contrats API First, opérations et autorisations

**Statut : contrat détaillé PROPOSÉ pour approbation G1. Pas d'OpenAPI exécutable ni d'endpoint implémenté.**
Réf. chapitre 17, ADR API-001 et décisions ARCH/GOV. Tous les contrats doivent être soumis aux tests de sécurité et figés en OpenAPI 3.1 avant G5.

## Architecture HTTP
- Domaine public des **protocoles IAM** : `https://auth.monarquegrp.com/` avec discovery, authorization, token, userinfo, logout, JWKS exposés conformément à Keycloak et OIDC. Ne **pas** réinventer ces routes en NestJS.
- **API de contrôle** : espace REST `/control/api/v1` exposé via réseau privé/VPN; hostname/route exacts à figer après audit proxy. Autorisation forte, access token distinct audience du plane, step-up pour changements sensibles, anti-CSRF pour clients cookie, idempotence.
- Endpoints d'exploitation interne : `/health/live`, `/health/ready` (ready et metrics non publics), diagnostics expurgés. La console Next.js n'est pas nécessaire.

## Routes d'administration candidates (normatives de conception, URL exacte à figer)
| Domaine | Commandes/ressources HTTP obligatoires | Contrôle |
|---|---|---|
| Identités | `GET /identities`, `GET /identities/{uuid}`, `PATCH /identities/{uuid}`, `POST /identities/{uuid}/suspend`, `POST /identities/{uuid}/restore` | Admin global; step-up pour suspension |
| Liaisons | `GET /identities/{uuid}/links`, `POST /identities/{uuid}/links/requests`, `POST /links/{id}/approve`, `POST /links/{id}/revoke` | Preuves de possession, anti-fusion |
| Clients et apps | `POST /applications`, `GET /applications`, `GET /applications/{id}`, `PATCH /applications/{id}`, `POST /applications/{id}/approve`, `POST /applications/{id}/activate`, `POST /applications/{id}/suspend` | Owner, approbation |
| OAuth configs | `POST /applications/{id}/clients`, `PATCH /clients/{id}`, `POST /clients/{id}/rotate-secret`, `POST /clients/{id}/revoke` | Admin central, reauth |
| Accès globaux | `GET /access-grants`, `POST /access-grants`, `DELETE /access-grants/{id}` | App-bounded; no self-escalation |
| Délégations | `POST /delegations`, `PATCH /delegations/{id}`, `POST /delegations/{id}/revoke` | Global admin, reauth |
| Approbations | `GET /approvals`, `POST /approvals/{id}/decisions` | Séparation proposer/décideur si règle applicable |
| Fédérations | `GET /federations`, `POST /federations`, `PATCH /federations/{id}`, `POST /federations/{id}/disable` | Admin central, mode test puis activation |
| Sessions | `GET /identities/{uuid}/sessions` (métadonnées autorisées), `POST /identities/{uuid}/revoke-sessions` | Admin global; aucun token retourné |
| Audit/incidents | `GET /audit/events`, `GET /incidents`, `POST /incidents`, `PATCH /incidents/{id}` | Auditeur ou admin habilité |
| Conformité | `POST /privacy-requests`, `GET /privacy-requests`, `POST /privacy-requests/{id}/actions` | Procédure dédiée |
| Exploitation | `GET /operations/status`, `GET /operations/outbox`, `POST /operations/outbox/{id}/retry` | Réseau privé; jamais admin public |

Cette liste définit la **couverture V1** et non l'obligation de conserver exactement tous ces noms d'URL. Le modèle officiel final et ses DTO seront figés par G1.

## Convention d'une écriture sensible
1. Authentifier l'administrateur via IAM, confirmer audience/scopes, authenticité du token et statut.
2. Exiger `auth_time` frais/step-up et rôle effectif au moment de l'opération.
3. Valider `If-Match`/version de ressource, payload JSON Schema, permissions et politique de séparation.
4. Écrire en transaction plane : état + outbox + audit à métadonnées expurgées.
5. Déclencher adapter Keycloak Admin REST par travail idempotent/reconciliation, jamais SQL Keycloak direct.
6. Répondre `202 Accepted` avec tracking ID si l'exécution IAM est asynchrone, `200/201` si effet confirmé. Ne pas afficher « activé » quand opération IdP échoue.
7. Audit/correlation ID réutilisés, aucune PII sensible ou secret dans messages d'erreur.

## Matrice minimale de contrôle
| Action | OWNER central | Admin d'app délégué | Utilisateur | M2M |
|---|---|---|---|---|
| Créer client OAuth | Autorisé après approbation selon workflow | Proposer seulement sur son app | Refus | Refus sauf automatisation explicitement autorisée |
| Suspension compte globale | Autorisé + step-up | Refus | Refus | Refus |
| Suspension accès à son app | Autorisé | Selon délégation bornée | Refus | Selon scope machine spécifique |
| Editer son profil | Autorisé sur soi | Autorisé sur soi | Autorisé après contrôle MFA | Refus |
| Voir audit global | Autorisé | Extraits autorisés sur app seulement | Refus | Refus |
| Créer rôle `realm-admin` Keycloak | Non via délégation d'app; processus d'exploitation spécial | Refus | Refus | Refus |
| Exporter toutes identités | Exception opérationnelle documentée | Refus | Refus | Refus |
| Recovery d'urgence | Procédure hors-bande, audit obligatoire | Refus | Refus | Refus |

## Types d'erreur et idempotence
- `401` identité insuffisante/invalid; `403` interdit; `404` sans révélation si ressource confidentielle; `409` conflit d'état/version/idempotence; `422` validation; `429` rate; `503` IAM ou DB dégradés (aucun bypass).
- `application/problem+json` avec `type`, `title`, `status`, `instance`, `trace_id`, `errors` facultatif sûr; ne pas inclure secrets/PII.
- `Idempotency-Key` générée côté client et stockée sous hash avec empreinte requête; replay identique restitue résultat, replay différent => `409`.
- Pagination curseur, recherche filtrée, tri allowlist, limites configurables; ne pas fournir de dump global par défaut.
- Contrats changés via version majeure ou période de compatibilité annoncée sauf correction de sécurité.

## Sécurité de l'API autonome
Un test d'acceptation doit réussir avec **console Next.js absente** et seule une identité de service ou d'administrateur légitime, sans désactiver MFA, RBAC ou réseau privé. Une panne de Keycloak n'implique pas une capacité de login local NestJS. Les actions qui requièrent un statut IAM frais refusent si la preuve n'est plus disponible.

**Références :** https://www.rfc-editor.org/rfc/rfc9700.html ; https://www.rfc-editor.org/rfc/rfc9457.html ; https://www.keycloak.org/server/configuration-production
