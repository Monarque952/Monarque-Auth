# Monarque Auth control plane

SIPER-first NestJS API. Keycloak remains the OIDC issuer; this service owns
global identity mappings and coarse application grants. It must not store HR
permissions or credentials.

## Local development

Requirements: Node.js 24.15+ and npm 11.

```powershell
npm ci
Copy-Item .env.example .env
npm run start:dev
```

The service binds to `127.0.0.1:3000` by default. With no local PostgreSQL
connection configured, liveness returns `200 {"status":"ok"}` and readiness
returns `503 {"status":"not_ready"}`. Do not point this development service
at production credentials or data.

## Verification

```powershell
npm run typecheck
npm test
```

The health endpoints follow the G1 contract at
`/control/api/v1/health/live` and `/control/api/v1/health/ready`.

The application metadata read endpoints require an access token with
`auth:control:read`. They return only Auth application registration metadata;
SIPER remains responsible for HR organization, establishment, membership and
permission checks. Identity reads return lifecycle metadata only; `displayName`
is `null` because the approved baseline stores no display profile. To initialize a local PostgreSQL database, set
`DATABASE_URL` to a disposable database and run `npm run db:migrate`. The
migration runner applies the G1 schema baseline transactionally and checks the
stored migration checksum on later runs.

`GET /control/api/v1/applications/{applicationId}/access-grants` requires
`auth:control:read` and returns bounded, cursor-paginated coarse grants for one
registered application. It exposes identity UUIDs and grant lifecycle fields;
it does not expose HR memberships or permissions and does not provision roles
in Keycloak.

`PUT /control/api/v1/applications/{applicationId}/access-grants/{identityId}`
and `POST .../revoke` require the critical scope, a fresh step-up and an
`Idempotency-Key`. They commit the grant state, operation, audit event and
minimal outbox event together. They only affect Auth-level product access;
SIPER remains the authority for memberships and permissions.

The headless read API also exposes safe operation state at
`GET /control/api/v1/operations/{operationId}` and bounded audit pages at
`GET /control/api/v1/audit/events`. Both require `auth:control:read`; audit
queries accept RFC 3339 `from`/`to` bounds and opaque continuation cursors.

`POST /control/api/v1/applications` requires `auth:control:critical`, fresh
step-up, and an `Idempotency-Key`. It creates only a `pending_review` record;
the application, operation, audit event, outbox event, and idempotency result
commit together. Replays return the original application, while reuse of a key
with a different body returns `409`. The free-form request reason is validated
and included in the idempotency request hash, then discarded; the audit stores
an event-specific reason code and environment without retaining user-authored
text.

`POST /control/api/v1/applications/{id}/approve` approves only a pending
application. `/activate` requires an active OAuth client and `/suspend`
suspends an approved or active application. These commands require the same
critical scope, fresh step-up, reason body and idempotency key, and write their
state change, operation, audit event and outbox event in one transaction.

## Access-token protection

`AccessTokenVerifier` accepts only RS256 access tokens from the configured
Keycloak issuer and control-plane audience. It checks expiration, not-before,
maximum token age, token type, subject and scopes. `AccessTokenGuard` also
requires an active `(issuer, subject)` link to an active Monarque identity;
`ScopeGuard` enforces route scopes. `StepUpGuard` is available for critical
operations and requires ACR `siper-phishing-resistant` with `auth_time` no more
than five minutes old (five-second future clock tolerance). Protected
controllers must attach the relevant guards and declare their G1 policy
explicitly. Application registration, approval and suspension use this guard.
The isolated G2 Keycloak POC now proves this callback on a virtual CTAP2
authenticator, but that is not yet an end-to-end qualification of this control
plane against a live issuer. Critical routes therefore remain unqualified in
this release and fail closed unless the configured token carries the required
claims. Production configuration requires an HTTPS issuer,
`AUTH_CONTROL_AUDIENCE` and `DATABASE_URL`.

`KeycloakAdminClient` uses a separate `client_credentials` service client for
user creation, email-verification actions, enable/disable, session revocation
and public PKCE client provisioning. It caches short-lived service tokens,
retries one rejected token, and maps provider failures without returning raw
upstream bodies. Set
`KEYCLOAK_ADMIN_CLIENT_ID` and `KEYCLOAK_ADMIN_CLIENT_SECRET` together in the
process environment; production configuration requires them, and they must
not be stored in Git or the control-plane database. The optional outbox worker
connects supported identity and grant events to this adapter when explicitly
enabled; it has not been tested against a live Keycloak instance.

Identity suspension, restoration and session revocation are exposed as
critical, step-up protected commands. They update only the global lifecycle
state and enqueue a minimal reconciliation event transactionally; this release
does not claim that Keycloak has already applied the change.

OAuth client metadata is readable through the application client page and the
client detail route. Responses contain no credential material or secret
reference. Public PKCE clients can be provisioned by the outbox worker after
approval; confidential clients fail closed until the approved external
secret-store contract is available. The development/CI adapter accepts an
injected `OAUTH_CLIENT_SECRETS_JSON` map from credential reference to secret;
production must replace that process-bound source with the approved secret
manager and rotation procedure.

`OUTBOX_WORKER_ENABLED` is `false` by default. When enabled, the worker claims
identity, application and client lifecycle events, retries transient provider
failures with a bounded backoff, leases claimed rows for crash recovery, and
moves exhausted events to `dead_letter`. Local review events are acknowledged
after their transaction commits; provider effects are limited to client
provisioning/suspension and application suspension.

Production configuration rejects startup unless the worker is explicitly
enabled. This is a startup safety guard, not evidence that a live Keycloak
reconciliation has been qualified.
