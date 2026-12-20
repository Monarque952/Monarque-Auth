# Chapitre 20 — Données, confidentialité et conservation

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **DAT-001** — Inventaire et classification PII : UUID, email, username, display_name, liens IdP, facteurs IAM dans Keycloak, addresses sessions, événements de sécurité, clients enregistrés, logs; aucune PII métier non requise.
- **DAT-002** — Minimisation par défaut: email vérifié, username, display name; téléphone facultatif; pas de sexe, nationalité, DOB ou adresse obligatoires au niveau global.
- **DAT-003** — Keycloak et control plane databases distinctes, accès moindre privilège, chiffrement du support, sauvegardes et secrets; toute donnée transférée vers SMTP ou journal est recensée.
- **DAT-004** — Cibles internes : 30 jours logs techniques et 365 jours audit sécurité, **provisoires** et à adapter aux obligations/rétention par catégorie; export, rectification, anonymisation/effacement avec preuve et exceptions légales.
- **DAT-005** — Consentement/notice, responsable de traitement, sous-traitants, localisation de données et sauvegardes, demandes utilisateur et incidents documentés; avis juridique à obtenir quand nécessaire, sans certificat de conformité implicite.
- **DAT-006** — Droits métiers appartenant aux apps : export Auth ne doit pas prétendre exporter tous les dossiers métiers des applications clientes; interface de coordination prévue.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
DAT-T01: vérification qu'aucun token/secret ne figure dans logs; DAT-T02: demande d'accès/rectification, suppression sous réserve de conservation; DAT-T03: export minimal multi-app sans fuite.

## Limites / décisions encore à prouver
Règles de juridiction/traitements transfrontaliers non réputées satisfaites par un choix technique ou prise de risque.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
