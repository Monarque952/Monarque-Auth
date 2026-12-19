# Cahier normatif Monarque Auth V1 — Index 00–27

**Date de rédaction : 31 octobre 2026**
**Statut : 28/28 chapitres RÉDIGÉS EN VERSION DE TRAVAIL, non approuvés G1.**
**Projet prioritaire :** Monarque Auth seulement; première livraison centrée SIPER, puis SIPER après qualification Auth G6. Investment Circle est reporté après validation du parcours SIPER.

**Décision de portée postérieure (19/12/2026) :** la première livraison Auth est centrée sur SIPER selon [le document 18](../18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md). Les exigences non nécessaires à SIPER sont reportées ; cette priorité ne transforme pas les brouillons en cahier approuvé et ne lève pas G0–G5.

## Lecture préalable
1. [Décisions architecturales adoptées](../08_DECISIONS_ARCHITECTURALES_ADOPTEES.md) : moteur Keycloak, control plane NestJS/TypeScript, PostgreSQL séparées, OIDC, politiques.
2. [Décisions utilisateur du 31/10](../14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md) : 16 réponses + deux contraintes supplémentaires.
3. [ADR Full API et infrastructure transitoire](../15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md) : API obligatoire, mono-hôte non HA et exception OPS-102 à décider.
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

Ces pièces constituent une révision G1 soumise au propriétaire. Elles ne valent ni approbation G1, ni autorisation G5, ni preuve de conformité.

## Matrice des décisions
| Sujet | État au 31/10/2026 | Conséquence |
|---|---|---|
| Keycloak, NestJS/TypeScript, PostgreSQL distinctes | ADOPTÉ | Stack inchangée |
| Full API indépendante du frontend et console cliente facultative | ADOPTÉ | Tout workflow accessible par HTTP contrôlé, sans Next.js |
| Login global contextualisé, FR/EN, data minimale | ADOPTÉ | V1 produit |
| Un seul admin central normal et recovery renforcé | ADOPTÉ | Procédure d'urgence à préciser/tester |
| Hostinger KVM2 partagé; aucun nouveau serveur avant mars | CONTRAINTE CONFIRMÉE | Dev/préprod possibles, HA absente |
| OPS-102 multi-hôtes à l'ouverture multi-apps | RÈGLE ANTÉRIEURE MAINTENUE | **Exception éventuelle OPEN, non signée** |
| Budget <100 USD/mois | LIMITE CONFIRMÉE | Devis/inventaire nécessaires |
| Ancien objectif du 31 janvier 2027 | REMPLACÉ le 19/12/2026 | SIPER-first; aucune échéance garantie |
| iOS vérifié | NON VÉRIFIÉ | Ne pas revendiquer essais sans preuve |
| G1/G2/G3/G4/G5/G6 | À OBTENIR | Aucun code avant G5; pas de qualification fictive |

## Revue qualité à effectuer avant approbation G1
- Relecture et approbation propriétaire des 28 chapitres, appendices, politiques de sécurité, états d'erreur et matrice SIPER-first.
- Revue et approbation du contrat OpenAPI 3.1, du schéma SQL candidat et de la matrice de droits; ces artefacts sont des propositions documentaires, non exécutables.
- Produire un POC Keycloak **G2** pour les hypothèses non prouvées, sans développement applicatif Auth avant G5.
- G3 : lecture seule de Monarque Connect; G4 : état exact du VPS, coûts, procédure recovery, DNS/SMTP, conformité et exploitation.
- Finaliser décisions sensibles, notamment **exception OPS-102** si le propriétaire veut un lancement réel multi-apps avant les nouveaux serveurs.
- Soumettre les risques restants avec décision d'approbation/refus explicite; ne jamais marquer G1/G5 réussis tacitement.

## Références externes
- Keycloak, configuration production : https://www.keycloak.org/server/configuration-production
- Keycloak, mode production : https://www.keycloak.org/server/configuration
- OAuth Security BCP RFC9700 : https://www.rfc-editor.org/rfc/rfc9700.html
- OAuth natif RFC8252 : https://www.rfc-editor.org/rfc/rfc8252.html
- JSON Problem Details RFC9457 : https://www.rfc-editor.org/rfc/rfc9457.html

**Ne pas interpréter « 28 chapitres rédigés » comme un cahier intégralement validé ni comme un feu vert G5.**
