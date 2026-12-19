# Chapitre 18 — Événements, outbox et intégrations

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **EVT-001** — Chaque mutation gouvernance du control plane commit ses changements avec événement dans outbox transactionnelle PostgreSQL, mêmes frontières DB uniquement.
- **EVT-002** — Livraison `at-least-once`; consumers appliquent idempotency key, réordonnancement contrôlé, retries exponentiels, dead-letter et réconciliation régulière.
- **EVT-003** — Événements IAM depuis Keycloak franchissent une frontière distincte; aucun exactly once cross-db revendiqué, pas de mutation directe DB Keycloak.
- **EVT-004** — Enveloppe événement V1 `event_id, type, version, subject_ref, occurred_at, producer, trace_id, data_minimal`; sans secrets, credentials, jetons et sans champs métier d'app non autorisés.
- **EVT-005** — Webhook partenaire seulement si explicitement approuvé, signature, anti-replay, endpoint allowlisted, politique timeout et journal. Secrets webhook rotatifs hors code.
- **EVT-006** — Suspension compte globale et accès app ont événement distinct pour éviter qu'une app efface toute identité en recevant révocation locale.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
EVT-T01: worker crash entre commit/ack => livraison répétée sans double action; EVT-T02: panne Keycloak ne supprime pas événement; EVT-T03: DLQ/replay/réconciliation.

## Limites / décisions encore à prouver
Bus externe Redis/Kafka non obligatoire V1; postgresql outbox suffisante jusqu'à preuve contraire.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
