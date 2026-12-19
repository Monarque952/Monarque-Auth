# Matrice de traçabilité et preuves G1 — SIPER-first

**Révision :** 0.1 — 19 décembre 2026
**Statut :** pièce de revue G1; toutes les preuves d'exécution restent planifiées.
**Portée :** premier parcours SIPER. Cette matrice organise les exigences déjà définies dans les 28 chapitres; elle ne transforme aucune proposition en décision propriétaire.

## Règles de lecture

- Chaque identifiant d'exigence est stable. OPS-102 est un identifiant transversal répété dans les chapitres où cette contrainte s'applique.
- Les identifiants de tests listés par chapitre sont des critères de recette conceptuels définis dans le chapitre. Ils devront être détaillés en cas de test, données synthétiques, résultat attendu et pièce probante avant G5/G6.
- Les exigences nécessaires à SIPER restent en proposition G1, sauf lorsqu'une décision antérieure adoptée est explicitement citée. Les exigences explicitement reportées sont conservées dans le cahier pour la suite; elles ne sont pas des prérequis au premier parcours SIPER.
- Une preuve documentaire ou une définition de test n'est pas une preuve d'exécution. Aucun test applicatif, POC ni contrôle d'infrastructure n'est déclaré exécuté ici.

## Exigences SIPER-first

| ID | État en G1 | Source et justification | Critère de preuve attendu | Chapitres |
|---|---|---|---|---|
| SIPAUTH-001 | Priorité adoptée; contrat du client à approuver | Décision 18; SIPER docs/AUTHENTICATION.md; RFC 9700 | Authorization Code + PKCE S256; state/nonce liés à la session; redirect URI exacte; rejet de PKCE absent/invalide et de state/nonce erronés | 09–10 |
| SIPAUTH-002 | Proposition G1 | Décision 18; SIPER OpenAPI; exigences de séparation des environnements | Client distinct par environnement; échec fermé si issuer, audience, algorithme ou client incorrect; secrets absents des clients publics et des réponses API | 09, 11, 13 |
| SIPAUTH-003 | Frontière adoptée; détails de mapping à approuver | Décision 08 ARCH-005/006; SIPER docs/CONNECT-COMPATIBILITY.md | Résolution sur (iss, sub) exact; changement d'e-mail sans changement d'identité liée; doublon d'e-mail sans fusion; parcours de révocation testé | 05, 11, 14 |
| SIPAUTH-004 | Exigence adoptée; politique détaillée proposée | Décision 08 SEC-101/102/103; règle d'e-mail vérifié | Vérification d'e-mail avant activation; token d'inscription/récupération à usage unique et expirant; récupération ne réinitialisant pas seule un facteur administrateur; refus si authentification fraîche requise absente | 06–07, 16 |
| SIPAUTH-005 | Frontière adoptée | Décision 08 GOV-101; décision 18; contrat SIPER | Suspension globale distincte du grant applicatif et de l'appartenance RH; aucun effet de bord entre apps; état non disponible => refus selon l'opération | 12, 14–15 |
| SIPAUTH-006 | Frontière adoptée; critères SIPER à confirmer dans son propre gate | SIPER docs/AUTHENTICATION.md, OpenAPI et modèle Prisma | JWT accepté seulement après vérification signature/iss/aud/exp/nbf/type; subject résolu par (iss,sub); principal sans membership, accès autre organisation/établissement et ressource interdite tous refusés | 11, 14–15, 19 |
| SIPAUTH-007 | Reporté sauf besoin opérationnel démontré | Décision 18; SIPER docs/AUTHENTICATION.md; aucun flux M2M démontré dans le dépôt consulté | Si retenu ultérieurement : client_credentials dédié, audience et scopes minimaux, impossible d'usurper un sujet humain; sinon aucune permission M2M n'est émise | 09, 11 |
| SIPAUTH-008 | Décision Full API adoptée; commandes exactes à approuver | Décisions 14–15; décision 18; chapitre 17 | Chaque workflow Auth retenu est appelable sans Next.js; rôles, step-up, idempotence et audit contrôlés; tests d'accès positif et 401/403 négatifs | 16–17, annexe A |
| SIPAUTH-009 | Gate d'exploitation obligatoire | OPS-102/103/104; décisions 15–16; chapitre 22 | Backup restauré dans un environnement isolé; délais observés et fenêtre de révocation publiés; aucune mise en production mono-hôte sans décision explicite sur OPS-102 | 22, annexe C |

## Couverture des chapitres normatifs 00–27

| Chapitre | Exigences stables recensées | Recette / critères conceptuels | Disposition pour SIPER-first |
|---|---|---|---|
| [00 Gouvernance](../00_gouvernance_documentaire.md) | DOC-001–004; OPS-102 | DOC-T01–02 | Socle applicable; preuves et décisions restent traçables |
| [01 Vision](../01_vision_perimetre_et_exclusions.md) | SCP-001–005; OPS-102 | SCP-T01–02 | Socle SIPER-first; MIC demeure séquentiel |
| [02 Glossaire](../02_glossaire_et_sources_de_verite.md) | GLO-001–005; OPS-102 | GLO-T01–03 | Socle applicable |
| [03 Frontières](../03_contexte_et_frontieres_de_confiance.md) | CTX-001–005; OPS-102 | CTX-T01–03 | Socle applicable; responsabilités Auth/SIPER distinctes |
| [04 Architecture](../04_architecture_logique_et_deploiement.md) | ARC-001–006; OPS-102 | ARC-T01–03 | Socle applicable; aucun déploiement engagé par G1 |
| [05 Registre d'identité](../05_registre_global_des_identites.md) | IDN-001–005; OPS-102 | IDN-T01–03 | Socle applicable; lien externe par issuer/subject |
| [06 Facteurs](../06_identifiants_et_authentificateurs.md) | CRE-001–005; OPS-102 | CRE-T01–03 | Socle applicable; détail récupération à éprouver |
| [07 Inscription et récupération](../07_inscription_verification_et_recuperation.md) | REG-001–006; OPS-102 | REG-T01–03 | Socle applicable aux comptes humains locaux |
| [08 Fédération](../08_federation_d_entreprise.md) | FED-001–005; OPS-102 | FED-T01–04 | Fédération IdP entreprise reportée pour SIPER initial; frontières et sécurité conservées |
| [09 Clients OAuth](../09_clients_et_autorisations_oauth.md) | CLI-001–005; OPS-102 | CLI-T01–04 | Client SIPER/env et OIDC retenus; M2M conditionnel |
| [10 SSO et UX](../10_oidc_sso_et_experience_login.md) | SSO-001–005; OPS-102 | SSO-T01–04 | Parcours OIDC SIPER; BFF à confirmer avec le vrai client |
| [11 Jetons et clés](../11_jetons_cles_et_validation.md) | TOK-001–005; OPS-102 | TOK-T01–03 | Socle applicable à chaque API SIPER |
| [12 Sessions et révocation](../12_sessions_logout_et_revocation.md) | SES-001–006; OPS-102 | SES-T01–04 | Socle applicable; durée résiduelle du JWT explicitée |
| [13 Registre d'applications](../13_registre_des_applications_et_partenaires.md) | APP-001–005 | APP-T01–03 | SIPER est enregistré et approuvé par Auth |
| [14 Frontières métier](../14_identites_profils_et_organisations_metier.md) | ORG-001–005 | ORG-T01–03 | Socle essentiel; employés et droits RH restent à SIPER |
| [15 Autorisations](../15_autorisation_hybride_et_politique_de_refus.md) | GOV-101; POL-001–006 | POL-T01–03 | Auth n'émet qu'un grant produit; refus métier dans SIPER |
| [16 Administration](../16_acces_et_administration_deleguee.md) | ADM-001–006 | ADM-T01–03 | Administration centrale minimale, MFA/step-up et audit |
| [17 API Full/headless](../17_contrats_api_publics_et_administration_headless.md) | API-001–007 | API-T01–04 | Full API applicable; le frontend n'est pas une dépendance |
| [18 Événements](../18_evenements_outbox_et_integrations.md) | EVT-001–006 | EVT-T01–03 | Audit/outbox/réconciliation nécessaires à la cohérence |
| [19 Menaces](../19_modele_de_menace_et_controles.md) | SEC-201–206 | SEC-T01–04 | Contrôles applicables; scénarios SIPER ajoutés au dossier G1 |
| [20 Confidentialité](../20_donnees_confidentialite_et_conservation.md) | DAT-001–006 | DAT-T01–03 | Socle applicable; pas de données RH réelles avant autorisations |
| [21 Console](../21_console_centrale_facultative.md) | GOV-103; UI-001–006 | UI-T01–03 | Console facultative; hors blocage si l'API couvre le workflow |
| [22 Continuité](../22_observabilite_disponibilite_et_reprise.md) | OPS-102; OPS-201–207 | OPS-T01–03 | Socle et gate de production; exigence multi-hôte non satisfaite |
| [23 Mises à niveau](../23_mises_a_niveau_et_compatibilite.md) | UPG-001–005 | UPG-T01–03 | Socle opérationnel; POC/version corrigée à revérifier en G2/G5 |
| [24 Migrations](../24_etude_des_migrations_existantes.md) | MIG-001–006 | MIG-T01–03 | Étude Connect seulement en G3; aucune migration SIPER ni Connect incluse |
| [25 Tests et preuves](../25_plan_de_tests_et_preuves.md) | TST-001–007; OPS-102 | TST-T01–04 | Socle applicable; scénarios G6 SIPER doivent utiliser des données synthétiques |
| [26 Définition V1](../26_definition_v1_et_roadmap.md) | V1-001–007; OPS-102 | V1-T01–03 | Redéfini pour la première livraison SIPER; extensions postérieures |
| [27 ADR et risques](../27_adr_risques_et_decisions_ouvertes.md) | ADR-201–206; ARCH-001; OPS-102/103 | ADR-T01–03 | Décisions ouvertes restent ouvertes jusqu'à décision explicite |

## Registre de risques et portes

Les menaces TH-SIP-01 à TH-SIP-08, leurs contrôles de conception et leurs preuves G6/G7 sont dans [DOSSIER_G1_SIPER.md](DOSSIER_G1_SIPER.md), section 7. Les preuves techniques associées à Keycloak, OIDC, MFA, recovery, révocation, reprise et compatibilité ne peuvent être produites qu'aux gates G2–G6. Le risque OPS-102 de mono-hôte doit rester visible jusqu'à décision de lancement ou de dérogation documentée.

## Livrables normatifs attachés

- [Contrat OpenAPI 3.1 proposé](../contracts/control-plane-v1.openapi.yaml) — surface de gestion Auth SIPER-first; ce n'est ni le protocole OIDC de Keycloak ni l'API RH SIPER.
- [Schéma PostgreSQL proposé](../contracts/control-plane-v1.sql) — modèle logique à revue G1, non exécuté et non une migration.
- [Dossier de conception G1 SIPER-first](DOSSIER_G1_SIPER.md) — décisions, flux, erreurs, droits, menaces et dépendances.
