# Chapitre 27 — ADR, risques et décisions ouvertes

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. G5 limité autorise le code local/CI synthétique; aucune production sur Hostinger Debian KVM2 partagé avant G4/G6 et HA. Le propriétaire vise un second hôte en mars 2027; l'ancienne cible du 31/01/2027 est remplacée comme urgence par le périmètre SIPER-first.

## Exigences spécifiques
- **ADR-201** — Décisions ADOPTÉES : ARCH-001/002 Keycloak/NestJS, deux DB, UUID global, pairwise, MFA/passkey, OIDC/PKCE, full API sans console, FR/EN, inscription app, admin unique, mail Hostinger et séquentialité Auth→MIC.
- **ADR-202** — Décisions FACTUELLES : nombre de comptes inconnu, Android et Windows/Linux disponibles, KVM2 Debian partagé, pas d'autre serveur payé avant mars 2027, budget marginal <100 USD. L'ancienne date cible 31/01/2027 a été remplacée comme urgence par la décision SIPER-first du 19/12/2026.
- **ADR-203** — Risques OUVERTS : OPS-102 non conforme sur mono-hôte, OPS-103 non démontré, ressources restantes KVM2 non auditées, coût backup non chiffré, DNS/TLS/mail non testés, absence de test iOS, cahier/procédure recovery admin à approuver.
- **ADR-204** — Baseline SIPER-first API et modèle de données approuvés en G1 via les contrats OpenAPI/SQL. Restent à produire/figer en G2–G6 : preuve Keycloak des scopes/grants et client_credentials, détail des essais d'intégration et alertes opérationnelles; aucune preuve POC n'est présumée.
- **ADR-205** — Dérogation OPS-102 approuvée le 21/12/2026 : le propriétaire accepte explicitement le mono-hôte, ses conséquences et le plan d'évolution HA. Le risque, la date de revue et le responsable de migration restent à maintenir ; accepter un budget seul ne constituerait toujours pas cette approbation.
- **ADR-206** — Tout changement sensible passe par ADR nouvelle et traçabilité vers exigence/test/commit. Ne pas transformer un risque en accepté sans décision explicite.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
ADR-T01: registre sans contradictions normatives; ADR-T02: 28 chapitres relus et approuvés G1; ADR-T03: feuille de preuve G2–G4 puis approbation G5 distincte.

## Limites / décisions encore à prouver
Les risques légaux, techniques et disponibilité demeurent séparés; aucune certification fictive.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
