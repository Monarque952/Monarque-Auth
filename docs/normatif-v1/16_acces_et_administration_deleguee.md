# Chapitre 16 — Accès et administration déléguée

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **ADM-001** — Un seul administrateur central de fonctionnement normal (propriétaire) avec MFA passkey résistant phishing; pas de second compte superadmin permanent caché.
- **ADM-002** — Console centrale UI optionnelle, administration réelle via API privés VPN/ réseau de confiance, moindre privilège, tokens audiencés courts, step-up <5 min pour opérations critiques.
- **ADM-003** — Administrateurs d'app : seulement leurs propres applications et leurs privilèges délégués, sans droits IAM directs ni accès credentials d'autres clients.
- **ADM-004** — Actions critiques : enregistrement client, octroi scopes sensibles, suspension globale, changement de facteur administrateur, modification IdP, clés/secrets, sauvegardes, recovery; exige justification et audit.
- **ADM-005** — Récupération propriétaire hors-bande, matériels/clefs hors ligne et procédure de restauration sur VPS testée; toute intervention emergency est limitée dans le temps et notifiée; ne pas présenter une seconde personne absente comme co-signataire.
- **ADM-006** — La récupération unique ne doit pas dépendre de la console facultative ni de l'e-mail en seul canal de preuve.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
ADM-T01: arrêt UI n'empêche aucune administration API; ADM-T02: admin d'app ne peut devenir global; ADM-T03: procédure de secours testée sur synthétique.

## Limites / décisions encore à prouver
La forme précise de l'habilitation de secours doit être approuvée G4.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
