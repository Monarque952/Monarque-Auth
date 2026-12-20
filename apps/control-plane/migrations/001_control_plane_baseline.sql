-- Monarque Auth control-plane schema baseline, derived from the owner-approved G1 contract.
-- Applied only to explicitly configured local/CI databases by the migration runner.
-- Target: PostgreSQL 16-compatible SQL. Keycloak tables remain Keycloak-owned.
-- PII, passwords, tokens, OAuth client secrets, and private keys are not stored here.

CREATE TABLE monarque_identity (
    id uuid PRIMARY KEY, -- application-generated UUIDv4
    status text NOT NULL CHECK (status IN (
        'provisioning', 'email_pending', 'active', 'suspended', 'deactivated'
    )),
    -- Opaque provider reference used only by the Keycloak adapter; never an API key.
    iam_user_ref varchar(255) UNIQUE,
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    suspended_at timestamptz,
    deactivated_at timestamptz,
    CHECK ((status <> 'suspended') OR suspended_at IS NOT NULL)
);

CREATE TABLE external_subject (
    id uuid PRIMARY KEY,
    monarque_identity_id uuid NOT NULL REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    issuer text NOT NULL CHECK (issuer ~ '^https://'),
    subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 512),
    trust_level text NOT NULL CHECK (trust_level IN ('local', 'verified_federated')),
    status text NOT NULL CHECK (status IN ('pending', 'active', 'revoked')),
    linked_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((status <> 'active') OR linked_at IS NOT NULL),
    CHECK ((status <> 'revoked') OR revoked_at IS NOT NULL),
    UNIQUE (issuer, subject)
);

CREATE INDEX external_subject_identity_idx
    ON external_subject (monarque_identity_id, status);

CREATE TABLE application_registration (
    id uuid PRIMARY KEY,
    slug varchar(63) NOT NULL CHECK (slug ~ '^[a-z][a-z0-9-]{1,62}$'),
    display_name varchar(120) NOT NULL,
    environment text NOT NULL CHECK (environment IN ('development', 'staging', 'production')),
    status text NOT NULL CHECK (status IN (
        'pending_review', 'approved', 'active', 'suspended', 'retired'
    )),
    access_policy text NOT NULL CHECK (access_policy IN ('invitation', 'approval')),
    created_by uuid REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    approved_by uuid REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    approved_at timestamptz,
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (slug, environment),
    CHECK (
        (status NOT IN ('approved', 'active')) OR
        (approved_by IS NOT NULL AND approved_at IS NOT NULL)
    )
);

CREATE TABLE oauth_client_registration (
    id uuid PRIMARY KEY,
    application_id uuid NOT NULL REFERENCES application_registration(id) ON DELETE RESTRICT,
    client_id varchar(128) NOT NULL UNIQUE,
    client_type text NOT NULL CHECK (client_type IN ('confidential_bff', 'public_pkce', 'confidential_service')),
    grant_type text NOT NULL CHECK (grant_type IN ('authorization_code', 'client_credentials')),
    audience varchar(128) NOT NULL,
    redirect_uris jsonb NOT NULL,
    allowed_scopes jsonb NOT NULL,
    sector_identifier_uri text,
    status text NOT NULL CHECK (status IN (
        'draft', 'pending_review', 'approved', 'provisioning',
        'active', 'suspended', 'retired'
    )),
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
    -- Reference to an external secret system only; no secret content in this DB.
    credential_secret_ref varchar(512),
    created_by uuid REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    approved_by uuid REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    approved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (jsonb_typeof(redirect_uris) = 'array'),
    CHECK (jsonb_typeof(allowed_scopes) = 'array'),
    CHECK (
        (client_type = 'public_pkce' AND grant_type = 'authorization_code' AND
            credential_secret_ref IS NULL AND jsonb_array_length(redirect_uris) > 0) OR
        (client_type = 'confidential_bff' AND grant_type = 'authorization_code' AND
            credential_secret_ref IS NOT NULL AND jsonb_array_length(redirect_uris) > 0) OR
        (client_type = 'confidential_service' AND grant_type = 'client_credentials' AND
            credential_secret_ref IS NOT NULL AND jsonb_array_length(redirect_uris) = 0 AND
            sector_identifier_uri IS NULL)
    ),
    CHECK (
        (status NOT IN ('approved', 'active')) OR
        (approved_by IS NOT NULL AND approved_at IS NOT NULL)
    ),
    UNIQUE (application_id, client_id)
);

CREATE INDEX oauth_client_app_status_idx
    ON oauth_client_registration (application_id, status);

CREATE TABLE application_access_grant (
    id uuid PRIMARY KEY,
    application_id uuid NOT NULL REFERENCES application_registration(id) ON DELETE RESTRICT,
    monarque_identity_id uuid NOT NULL REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    status text NOT NULL CHECK (status IN ('active', 'revoked', 'expired')),
    reason_code varchar(64) NOT NULL,
    granted_by uuid NOT NULL REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz,
    revoked_by uuid REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    CHECK ((status <> 'revoked') OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL))
);

CREATE UNIQUE INDEX one_active_grant_per_identity_application
    ON application_access_grant (application_id, monarque_identity_id)
    WHERE status = 'active';

CREATE INDEX access_grant_identity_status_idx
    ON application_access_grant (monarque_identity_id, status);

CREATE TABLE control_operation (
    id uuid PRIMARY KEY,
    operation_type varchar(128) NOT NULL,
    target_type varchar(64) NOT NULL,
    target_id varchar(128) NOT NULL,
    status text NOT NULL CHECK (status IN (
        'pending', 'running', 'succeeded', 'failed_retryable', 'failed_terminal'
    )),
    safe_error_code varchar(64),
    correlation_id varchar(128) NOT NULL,
    created_by uuid REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz
);

CREATE INDEX control_operation_status_time_idx
    ON control_operation (status, created_at);

CREATE TABLE outbox_event (
    id uuid PRIMARY KEY,
    operation_id uuid REFERENCES control_operation(id) ON DELETE RESTRICT,
    event_type varchar(128) NOT NULL,
    schema_version integer NOT NULL CHECK (schema_version > 0),
    payload_minimal jsonb NOT NULL,
    state text NOT NULL CHECK (state IN ('pending', 'delivering', 'delivered', 'dead_letter')),
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    delivered_at timestamptz,
    last_safe_error_code varchar(64)
);

CREATE INDEX outbox_ready_idx
    ON outbox_event (next_attempt_at, created_at)
    WHERE state IN ('pending', 'delivering');

CREATE TABLE audit_event (
    id uuid PRIMARY KEY,
    event_type varchar(128) NOT NULL,
    actor_identity_id uuid REFERENCES monarque_identity(id) ON DELETE RESTRICT,
    target_type varchar(64) NOT NULL,
    target_id varchar(128),
    outcome text NOT NULL CHECK (outcome IN ('succeeded', 'denied', 'failed')),
    reason_code varchar(64),
    correlation_id varchar(128) NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now(),
    safe_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    CHECK (jsonb_typeof(safe_metadata) = 'object')
);

CREATE INDEX audit_event_time_idx
    ON audit_event (occurred_at DESC, id DESC);

CREATE INDEX audit_event_target_idx
    ON audit_event (target_type, target_id, occurred_at DESC);

CREATE TABLE idempotency_record (
    id uuid PRIMARY KEY,
    actor_key_hash varchar(128) NOT NULL,
    idempotency_key_hash varchar(128) NOT NULL,
    request_hash varchar(128) NOT NULL,
    response_status integer,
    operation_id uuid REFERENCES control_operation(id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    UNIQUE (actor_key_hash, idempotency_key_hash),
    CHECK (expires_at > created_at)
);

CREATE INDEX idempotency_expiry_idx
    ON idempotency_record (expires_at);

-- G1 invariants:
-- * no cascade delete across identities, grants, audit, or operations;
-- * email and verification state remain in Keycloak; no email-based DB joins;
-- * every control-plane mutation commits its state, audit event, and outbox event
--   in one control-plane DB transaction;
-- * external Keycloak effects are at-least-once, idempotent, and reconciled;
-- * credentials and raw OAuth tokens never appear in any table or audit metadata;
-- * production DB role must deny UPDATE/DELETE on audit_event to the application
--   writer; external audit export and retention policy are fixed at G4.
