# Annexe B — Modèle conceptuel, contraintes et machines d'état

**Statut : projet de schéma normatif à approuver G1.** Aucune migration SQL ni table opérationnelle n'est créée ici.

## Autorités et entités du control plane
- `monarque_identities(id UUIDv4 PK, display_name, status, created_at, updated_at)` : aucune donnée credential; statut central de registre.
- `identity_contacts(identity_id FK, encrypted_email, email_lookup_digest, verified_source, updated_at)` : e-mail contact mutable, pas clé durable.
- `external_subjects(id, identity_id, issuer, subject, trust_level, linked_at, revoked_at)` avec UNIQUE(`issuer`,`subject`) et aucun auto-link via e-mail.
- `applications(id, slug, owner_identity_id, environment, status, access_policy, approved_by, created_at)` : unique slug par env.
- `oauth_client_registrations(id, application_id, client_type, public_id, audience_ref, redirect_uri_set_ref, jwks_ref, state, revision)` : secrets hors table en clair et non retournés par GET; public_id lié à env.
- `global_access_grants(id, identity_id, application_id, scope, issued_by, expires_at, revoked_at)` : ne comprend aucun rôle métier local.
- `delegations(id, actor_id, application_id, action_set, starts_at, ends_at, revoked_at)` : scope borné, ne peut s'auto-étendre.
- `approval_requests(id, resource_type, resource_id, requested_by, approver, status, reason, decided_at)` : politique de séparation selon acte.
- `federation_connections(id, provider_type, trust_policy_ref, config_secret_ref, state, last_verified_at)` : pas de secrets en texte clair.
- `security_audit(id, event, actor_ref, target_ref, correlation_id, occurred_at, safe_metadata, prev_hash, event_hash)` : append-only logique et copie externe.
- `outbox_events(id, event_name, schema_version, payload_ref, state, attempts, next_retry_at, created_at)` et `delivery_receipts(event_id, consumer_id, received_at)`.
- `privacy_cases(id, identity_ref, kind, status, opened_at, closed_at)`, `security_incidents(id, severity, state, opened_at, closed_at)`.
- `environment_configs(id, environment, issuer_ref, allowed_audiences, key_rotation_policy, status)` : aucune clé privée dedans en clair.

Les tables internes Keycloak sont **exclusivement gérées par Keycloak**. Aucune FK SQL cross-base ou mutation directe. La correspondance UUID et sujets est validée par service applicatif et reconciliation.

## Machines d'état et refus
### Création d'un compte
`REQUESTED -> EMAIL_PENDING -> VERIFIED -> ACTIVE -> SUSPENDED -> DEACTIVATED`. 
- Aucun droit app automatique au passage ACTIVE.
- Retour EMAIL_PENDING si preuve non vérifiée; ré-envoi limité; collision username -> proposition alternative.
- Réactivation suspendue uniquement par acteur autorisé, pas simple nouveau mail.

### Création d'un client
`DRAFT -> PENDING_REVIEW -> APPROVED -> PROVISIONING -> ACTIVE -> SUSPENDED -> RETIRED`.
- Pas de DRAFT -> ACTIVE direct; PROVISIONING en erreur reste récupérable; pas d'activation si Keycloak refuse configuration.
- Modification redirection/scopes appelle nouvelle revue et version, pas une mise à jour libre du client actif.

### Association IdP
`UNLINKED -> LINK_REQUESTED -> PROOF_VERIFIED -> LINKED -> REVOKED`.
- Même email ne remplace pas preuve de possession; lier un autre sujet déjà lié => erreur et enquête manuelle.
- Déconnexion lien ne supprime pas automatiquement identité Monarque ni identité d'app externe.

### Révocation accès app
`PROPOSED -> APPROVED -> ACTIVE -> REVOKED/EXPIRED`.
- Une révocation bloque nouveaux accès globaux et publie événement; l'app doit recalculer sa membership et permissions métiers.
- Ne pas supposer invalidation instantanée de JWT déjà émis sans mécanisme adéquat.

## Transactions et cohérence
Une transaction contrôlée peut modifier tables plane + outbox atomiquement; les opérations Keycloak Admin REST sont des effets externes **réconciliables**. Retries idempotents et DLQ; pas de exactly-once cross-DB. En cas de succès plane et panne IdP, opération `PROVISIONING` ou `FAILED_RETRYABLE`, jamais `ACTIVE` mensonger.

## API et audit
Toute création/approbation/revocation est rattachée à un principal vérifié, une ressource, une version, un id de corrélation et un événement d'audit. Les traitements batch et M2M utilisent une identité service distincte de toute personne humaine.

## Tests structurants (non exécutés)
- Attribution UUID unique sous créations concurrentes; email et username modifiables.
- Même email pour deux sujets distincts → aucun auto-link.
- Crash après commit plane et avant appel Keycloak → retry idempotent.
- Révocation membership app A n'efface pas compte global ni membership app B.
- Impossible pour admin app de réattribuer un grant `realm-admin` ou de contourner la double validation réellement imposée.

**Références :** décisions ARCH-003 à 007, GOV-101 à 104 et chapitres 05, 13–18 du cahier.
