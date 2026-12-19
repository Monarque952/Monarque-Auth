# Chapitre 26 — Définition V1 et roadmap

## Convention et périmètre
- **NORMATIF — BASELINE SIPER-FIRST APPROUVÉE EN G1 PAR LE PROPRIÉTAIRE LE 19/12/2026.** Les exigences d'extension hors portée SIPER restent proposées ou reportées selon la décision 18. Aucun test, déploiement, conformité ni gate technique n'est présumé réussi.
**Frontière Full API** : Keycloak gère l'IAM, control plane NestJS/TypeScript fournit API autonome, deux bases PostgreSQL séparées; console Next.js client facultatif. Pas de code avant G5. Infrastructure initiale Hostinger Debian KVM2 partagée, dépenses additionnelles <100 USD/mois, pas de nouveau serveur avant mars 2027. La date du 31/01/2027 n'est plus une urgence ni un engagement; le périmètre est SIPER-first selon la décision 18.

## Exigences spécifiques
- **V1-001** — Première livraison SIPER : IdP Keycloak sécurisé + plane NestJS Full API autonome, comptes humains vérifiés, facteurs et récupération, SSO OIDC, clients et grants SIPER, audit, outbox, opérations de contrôle minimales et runbooks. Cette première livraison n'inclut pas automatiquement la fédération SAML, les délégations génériques, les clients natifs ni la console facultative; chaque extension attend un besoin confirmé et un gate ultérieur.
- **V1-002** — Interfaces du parcours retenu en français/anglais; JWT avec issuer/audience et claims minimaux, API REST/OpenAPI et client de référence utilisables sans frontend de produit. Les langues et plateformes sont vérifiées uniquement pour les surfaces réellement incluses dans la qualification SIPER.
- **V1-003** — Priorité exécution : G0/G1 docs → G2 POC → G3 étude Connect → G4 infra/sécurité → G5 autorisation propriétaire → livraison Auth SIPER-first → G6 qualifié → G7 pilote réel SIPER → extensions dont MIC après validation SIPER.
- **V1-004** — Fonctionnalités exclues : Google/Apple social login, SMS OTP obligatoire, SCIM public, portail partenaire libre-service, multi-region actif-actif, migration massive produits anciens, billing de clients.
- **V1-005** — Aucune date de livraison promise; le calendrier est estimé après G1–G4. Aucun serveur supplémentaire payé avant mars 2027; OPS-102 n'est pas satisfait par le mono-hôte et aucune exception n'est implicite.
- **V1-006** — Le support d'une plateforme est déclaré uniquement si elle est dans le parcours SIPER retenu et si des essais représentatifs produisent une preuve. Aucun support iOS n'est présumé.
- **V1-007** — Release technique et état conformité juridico-opérationnelle sont suivis distinctement ; aucun SLA inventé, aucune fonctionnalité future activée en douce.

## Scénarios et conditions de refus
Une identité présente dans Keycloak n'accorde pas à elle seule de droits dans une application. Toute API doit vérifier acteur, audience, scopes et permission; les erreurs doivent échouer sans exposition de secrets, de tokens ni de données d'un autre client. L'interface personnalisée ne doit ni contenir la logique de gouvernance ni être indispensable au bon fonctionnement des services. Les pannes des fournisseurs externes sont journalisées et traitées selon stratégie fail-closed lorsque l'action exige une preuve fraîche.

## Vérification attendue (non exécutée)
V1-T01: matrice SIPER-first relie chaque exigence incluse à une source et une preuve G6; V1-T02: toutes APIs de contrôle retenues opèrent sans console; V1-T03: qualification G6 et risques résiduels sont publiés avant toute demande de pilote G7.

## Limites / décisions encore à prouver
Le cahier complet G1 n'est pas équivalent à un feu vert G5. Aucun code avant G5.

## Source et traçabilité
`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md`, `docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md`, `docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md`. Protocoles : https://www.rfc-editor.org/rfc/rfc9700.html ; IAM : https://www.keycloak.org/server/configuration-production.
