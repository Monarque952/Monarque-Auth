# Chapitre 23 — Mises à niveau et compatibilité

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **UPG-001** — Versions Keycloak et Node/NestJS/PostgreSQL épinglées et choisies corrigées au jour de la construction; SBOM, sources, hashes/images vérifiées, mises à jour de sécurité suivies.
- **UPG-002** — Migration Keycloak testée sur copie, sauvegarde complète, compatibilité OIDC/JWKS/realm export et mode rollback; ne jamais toucher à schéma interne Keycloak depuis plane.
- **UPG-003** — Changer `issuer`/hostname peut invalider clients et sujets; une migration exige plan de maintien du hostname public, redirect URIs, rotation de certificats et testing d'identité stable.
- **UPG-004** — Déploiement API par version, migrations SQL expansives/compatibles puis nettoyage; `/api/v1` compat 12 mois cible sauf patch de sécurité.
- **UPG-005** — Procédures rollback Keycloak/plane/DB testées avant passage prod, avec gestion sessions et outbox à rejouer sans double effet.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
UPG-T01: migration N→N+1 sur fixtures, rollback DB validé; UPG-T02: OIDC clients référence continuent; UPG-T03: événements idempotents après rollback.

## Limites / décisions encore à prouver
Pas de version Keycloak « actuelle » supposée; sélection de release corrigée au moment du POC.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
