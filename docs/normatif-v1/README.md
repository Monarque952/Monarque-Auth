# Cahier normatif Monarque Auth V1 — Index 00–27

**Date de rédaction : 31 octobre 2026**
**Statut : baseline SIPER-first des 28 chapitres et contrats APPROUVÉE EN G1 par le propriétaire le 19/12/2026.** Les extensions explicitement reportées restent proposées; aucune preuve d'exécution ni autorisation G5 n'en découle.
**Projet prioritaire :** Monarque Auth seulement; première livraison centrée SIPER, puis SIPER après qualification Auth G6. Investment Circle est reporté après validation du parcours SIPER.

**Décision de portée postérieure (19/12/2026) :** la première livraison Auth est centrée sur SIPER selon [le document 18](../18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md). Les exigences non nécessaires à SIPER sont reportées ; cette priorité ne transforme pas les brouillons en cahier approuvé et ne lève pas G0–G5.

## Lecture préalable
1. [Décisions architecturales adoptées](../08_DECISIONS_ARCHITECTURALES_ADOPTEES.md) : moteur Keycloak, control plane NestJS/TypeScript, PostgreSQL séparées, OIDC, politiques.
2. [Décisions utilisateur du 31/10](../14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md) : 16 réponses + deux contraintes supplémentaires.
3. [ADR Full API et infrastructure transitoire](../15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md) : API obligatoire, mono-hôte non HA et dérogation OPS-102 approuvée.
4. [Gates et date cible](../16_GATES_ET_ECHEANCE_JANVIER_2027.md) : G1/G2/G4/G5/G6 non automatiquement satisfaits.
5. [Consignes Codex](../../AGENTS.md) : aucun code applicatif Auth avant approbation G5.

## Chapitres 00 à 27
- [00 — Gouvernance documentaire](00_gouvernance_documentaire.md)
- [01 — Vision et périmètre](01_vision_perimetre_et_exclusions.md)
- [02 — Glossaire](02_glossaire_et_sources_de_verite.md)
- [03 — Confiance et frontières](03_contexte_et_frontieres_de_confiance.md)
- [04 — Architecture et déploiement](04_architecture_logique_et_deploiement.md)
- [05 — Registre d'identité](05_registre_global_des_identites.md)
- [06 — Facteurs](06_identifiants_et_authentificateurs.md)
- [07 — Enrôlement et récupération](07_inscription_verification_et_recuperation.md)
- [08 — Fédération](08_federation_d_entreprise.md)
- [09 — Clients OAuth](09_clients_et_autorisations_oauth.md)
- [10 — SSO et UX](10_oidc_sso_et_experience_login.md)
- [11 — Tokens et clés](11_jetons_cles_et_validation.md)
- [12 — Sessions et révocation](12_sessions_logout_et_revocation.md)
- [13 — Registre des apps](13_registre_des_applications_et_partenaires.md)
- [14 — Frontières métier](14_identites_profils_et_organisations_metier.md)
- [15 — Politique autorisations](15_autorisation_hybride_et_politique_de_refus.md)
- [16 — Administration](16_acces_et_administration_deleguee.md)
- [17 — API Full/headless](17_contrats_api_publics_et_administration_headless.md)
- [18 — Événements](18_evenements_outbox_et_integrations.md)
- [19 — Modèle de menaces](19_modele_de_menace_et_controles.md)
- [20 — Confidentialité](20_donnees_confidentialite_et_conservation.md)
- [21 — Console facultative](21_console_centrale_facultative.md)
- [22 — Observabilité et continuité](22_observabilite_disponibilite_et_reprise.md)
- [23 — Mises à niveau](23_mises_a_niveau_et_compatibilite.md)
- [24 — Étude migrations](24_etude_des_migrations_existantes.md)
- [25 — Tests et preuves](25_plan_de_tests_et_preuves.md)
- [26 — Définition V1](26_definition_v1_et_roadmap.md)
- [27 — ADR et risques](27_adr_risques_et_decisions_ouvertes.md)

## Annexes détaillées
- [Annexe A — Contrats API, routes et matrice de droits](ANNEXE_A_CONTRATS_API_ET_AUTORISATIONS.md).
- [Annexe B — Modèle de données et machines d'état](ANNEXE_B_MODELE_CONCEPTUEL_ET_MACHINES_ETATS.md).
- [Annexe C — VPS KVM2, budget, disponibilité, migration après mars](ANNEXE_C_TOPOLOGIE_COUTS_ET_MIGRATION_MARS_2027.md).

## Dossier de revue G1 SIPER-first
- [Dossier de conception SIPER-first](g1/DOSSIER_G1_SIPER.md) — portée initiale, flux, frontières de responsabilité, droits, menaces et décisions à confirmer.
- [Matrice de traçabilité et preuves G1](g1/MATRICE_G1_PREUVES.md) — SIPAUTH-001–009, inventaire des exigences et critères de recette associés aux chapitres.
- [Contrat OpenAPI 3.1 proposé](contracts/control-plane-v1.openapi.yaml) — surface du control plane, non implémentée.
- [Schéma PostgreSQL proposé](contracts/control-plane-v1.sql) — modèle candidat, non exécuté et non une migration.

Ces pièces constituent la baseline G1 SIPER-first approuvée par le propriétaire le 19/12/2026. Elles ne valent ni preuve de conformité, ni autorisation G5.

## Qualification expérimentale G2
- [Plan POC Keycloak SIPER-first](g2/PLAN_QUALIFICATION_KEYCLOAK.md) — matrice de preuves, limites et critères de sortie ; qualification G2 limitée PASS en CI isolée.
- [Workflow Keycloak G2](../../.github/workflows/keycloak-g2-poc.yml) — POC éphémère hébergé sur GitHub Actions, sans connexion aux produits ni à l'infrastructure réelle.
- [Harness expérimental](../../poc/g2-keycloak/) — scripts et dépendances isolés du produit ; ne constitue pas du code applicatif Auth.

## Suivi de réalisation
- [Phase 0 — baseline et matrice de suivi](gates/PHASE_0_BASELINE_ET_SUIVI.md) — commit de référence, périmètre, couverture Full API, exigences SIPAUTH et blocages ouverts.
- [Phase 1 — implémentation Full API](gates/PHASE_1_FULL_API_IMPLEMENTATION.md) — sept opérations SIPER-first ajoutées, couverture de présence 26/26 et limites de qualification restantes.
- [Phase 2 — contrat HTTP et réconciliation outbox](gates/PHASE_2_HTTP_OUTBOX_ET_SUIVI.md) — smoke HTTP, worker applicatif/client et garde-fou secret-store.
- [Phase 3 — frontière de secrets et provider live](gates/PHASE_3_SECRET_STORE_ET_PROVIDER_LIVE.md) — clients confidentiels, injection externe et test Keycloak éphémère.
- [Phase 4 — sécurité, reprise et compatibilité](gates/PHASE_4_OPERATIONAL_READINESS.md) — audit dépendances, SBOM, migration idempotente et sauvegarde/restauration PostgreSQL isolée.
- [Phase 5 — Go/No-Go production](gates/PHASE_5_GO_NO_GO_PRODUCTION.md) — garde-fou exécutable et décision actuelle `NO-GO` tant que G4/G6 ne sont pas clos.
- [Phase 6 — qualification G6 SIPER-first](gates/PHASE_6_G6_SIPER_QUALIFICATION.md) — parcours OIDC humain, M2M, grants, refus et suspension sur environnement isolé.
- [Phase 7 — pilote réel G7 SIPER](gates/PHASE_7_G7_SIPER_PILOTE.md) — qualification synthétique mono-hôte partielle ; production NO-GO et preuves complémentaires ouvertes.
- [Décision de déploiement mono-hôte et OPS-102](../19_DECISION_DEPLOIEMENT_MONOHOTE_ET_OPS102.md) — risque OPS-102 accepté, HA reportée comme évolution recommandée.

## Matrice des décisions
| Sujet | État au 31/10/2026 | Conséquence |
|---|---|---|
| Keycloak, NestJS/TypeScript, PostgreSQL distinctes | ADOPTÉ | Stack inchangée |
| Full API indépendante du frontend et console cliente facultative | ADOPTÉ | Tout workflow accessible par HTTP contrôlé, sans Next.js |
| Login global contextualisé, FR/EN, data minimale | ADOPTÉ | V1 produit |
| Un seul admin central normal et recovery renforcé | ADOPTÉ | Procédure d'urgence à préciser/tester |
| Hostinger KVM2 partagé; aucun nouveau serveur avant mars | CONTRAINTE CONFIRMÉE | Dev/préprod possibles, HA absente |
| OPS-102 multi-hôtes à l'ouverture multi-apps | RISQUE ACCEPTÉ LE 21/12/2026 | **Déploiement mono-hôte autorisé; OPS-102 reste non satisfaite et devient une évolution HA recommandée** |
| Budget <100 USD/mois | LIMITE CONFIRMÉE | Devis/inventaire nécessaires |
| Ancien objectif du 31 janvier 2027 | REMPLACÉ le 19/12/2026 | SIPER-first; aucune échéance garantie |
| iOS vérifié | NON VÉRIFIÉ | Ne pas revendiquer essais sans preuve |
| Gates au 21/12/2026 | G0/G1/G2/G3 PASS; G4 en cours; G5 limité APPROUVÉ dev/CI; G6 PASS synthétique; G7 non exécuté | Mono-hôte autorisable après preuves restantes et Go/No-Go; OPS-102 n'est plus un blocage autonome |

## Suite des gates après approbation G1
- G2 : éprouver OIDC humain, client_credentials backend, attribution/retrait des scopes SIPER, WebAuthn si retenue, pairwise, récupération et compatibilité Keycloak.
- G3 : lecture seule de Monarque Connect; aucun changement de ce produit.
- G4 : valider l'infrastructure, les coûts, la restauration, la confidentialité/juridiction, les runbooks et accepter formellement le risque mono-hôte OPS-102.
- G5 : le feu vert limité du 20/12 autorise le code Auth local/CI synthétique; un G5 production distinct reste requis avant déploiement ou trafic réel.

## État de revue des gates (20/12/2026)

| Gate | État courant | Preuve / limite |
|---|---|---|
| G0 | PASS — réconciliation documentaire | 09/16 et l'index normatif concordent sur G1 approuvé, G2 qualifié, G3 documenté, G4 production bloqué et G5 limité dev/CI approuvé. |
| G1 | APPROUVÉ | Décision propriétaire du 19/12/2026 et contrats candidats versionnés. |
| G2 | PASS — qualification technique limitée | Keycloak 26.8.3, OIDC/PKCE, pairwise, grants, passkey virtuelle, callback step-up ACR 2, rotation, upgrade/rollback patch et restore prouvés dans le run [#50685716483](https://github.com/jupi-z/Monarque-Auth/actions/runs/50685716483). Appareils physiques et intégration control plane restent hors preuve. |
| G3 | PASS — étude documentaire | Core/BFF connu sur SHAs `main` stables; migration Connect reportée après G6 et exige ADR/inventaire futur. |
| G4 | EN COURS | DNS/TLS Auth confirmés mais upstream absent, hôte unique accepté comme risque, restauration fournisseur estimée 2 h 46; coût/juridiction, mail et restauration Auth restent à prouver. |
| G5 | APPROUVÉ — portée limitée dev/CI, mono-hôte autorisable | Décisions propriétaires des 20–21/12/2026; un Go/No-Go production reste requis après les preuves G4 applicables et G6. |

Ces statuts décrivent la décision de développement, pas une qualification d'exploitation. Le G5 limité autorise le code local/CI synthétique; l'approbation production dépend toujours des preuves G4 applicables, de G6 et du Go/No-Go. OPS-102 est un risque accepté et une évolution recommandée, pas un veto autonome.

## Références externes
- Keycloak, configuration production : https://www.keycloak.org/server/configuration-production
- Keycloak, mode production : https://www.keycloak.org/server/configuration
- OAuth Security BCP RFC9700 : https://www.rfc-editor.org/rfc/rfc9700.html
- OAuth natif RFC8252 : https://www.rfc-editor.org/rfc/rfc8252.html
- JSON Problem Details RFC9457 : https://www.rfc-editor.org/rfc/rfc9457.html

**Ne pas interpréter « 28 chapitres rédigés » comme un cahier intégralement validé ni comme un feu vert G5 production.**
