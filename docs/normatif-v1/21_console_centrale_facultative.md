# Chapitre 21 — Console centrale facultative

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027; ancienne cible du 31/01/2027 remplacée comme urgence par le périmètre SIPER-first; échéance non définie.

## Exigences spécifiques
- **UI-001** — Console Next.js est un client facultatif du control plane et non un composant requis de la disponibilité Keycloak ou API NestJS. Toutes ses capacités sont accessibles par API protégée.
- **UI-002** — Si elle est réalisée, la console présente les fonctions correspondant à la portée approuvée. Partenaires, fédérations, délégations et incidents sont des extensions et ne retardent pas la première livraison SIPER.
- **UI-003** — FR/EN complets, identité MonarQue Group avec actifs officiels; design flat sans ombres superflues, accessibilité clavier et taille responsive.
- **UI-004** — API vérifie toutes permissions; la présence d'une page admin n'autorise aucune opération sans scope et permission; aucune route Next.js n'accède directement à DB ni à Admin REST Keycloak côté navigateur.
- **UI-005** — État erreur/chargement/retrait permis, aucune valeur de token ou secret dans HTML, JS, localStorage ou traces client; accès console administrative via réseau privé/VPN.
- **UI-006** — Le contrôle API via CLI REST démontre l'absence de dépendance GUI. L'UI ne devient pas un gate fonctionnel pour la capacité API headless.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
UI-T01: supprimer/arrêter console tout en conservant création client via API; UI-T02: traductions sans clés manquantes; UI-T03: tests RBAC via appels HTTP directs.

## Limites / décisions encore à prouver
Le choix Next.js est conservé depuis GOV-103; la console demeure facultative pour SIPER-first et n'est jamais nécessaire pour exécuter ni administrer l'API.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
