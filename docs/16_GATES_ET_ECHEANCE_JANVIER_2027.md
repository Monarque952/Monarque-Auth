# 16 — Jalons G0–G7 et cible du 31 janvier 2027

**Date de décision initiale** : 31 octobre 2026. **Mise à jour de portée** : 19–20 décembre 2026. La cible générale V1 avant le 31/01/2027 a été remplacée comme urgence par la priorité SIPER-first; aucun engagement de livraison n'est fixé.

| Gate | Livrable / preuve | État au 21/12/2026 |
|---|---|---|
| G0 | cohérence de toutes décisions, registre ADR | PASS — statuts synchronisés sur les preuves G1–G4 et la décision G5 limitée du 20/12/2026 |
| G1 | Baseline SIPER-first des chapitres 00–27, matrices tests/flux/erreurs et contrats | APPROUVÉ explicitement par le propriétaire le 19/12/2026; extensions hors périmètre restent proposées |
| G2 | POC Keycloak reproductible, protocole, WebAuthn, pairwise, fédération, mises à niveau | PASS — candidat Keycloak 26.8.3 SIPER-first qualifié dans CI isolée; upgrade/rollback patch inclus |
| G3 | inventaire/document de compatibilité Monarque Connect, **sans modifier son code** | PASS — Core et BFF connu documentés sur `main`; transition Connect exclue jusqu'après G6 et décision ADR ultérieure |
| G4 | inventaire VPS, coût, risques, backup, sécurité, domaines, topologie, modèles d'accès | EN COURS — inventaire hPanel/SSH effectué; disque 67 %, DNS/TLS Auth confirmés mais upstream absent, backups hebdo (restauration estimée 2 h 46), coût/juridiction, mail et reprise Auth non validés. Le risque OPS-102 mono-hôte est accepté par décision du 21/12/2026 et n'est plus un blocage autonome |
| G5 | approbation propriétaire explicite, plan Codex, CI, exigences et go/no-go de développement | APPROUVÉ limité — code Auth local/CI et données synthétiques; déploiement mono-hôte possible après G4 applicable, G6 et Go/No-Go production. Le second hôte reste une évolution recommandée |
| G6 | Livraison Auth centrée SIPER, contrat humain/M2M et sécurité qualifiés sur clients de référence et données synthétiques | PASS technique synthétique — CI `50840130303` sur merge SHA `583d7a1`; restauration et exploitation restent G4, G7 réel différé |
| G7 | Premier pilote réel SIPER après G6, puis extension ultérieure à MIC selon contrat et décision séparés | NON EXÉCUTÉ — préflight bloqué par l'autorisation et l'environnement |

## Ordre de travail recommandé
1. **Conception :** chapitres 00–27, registre normatif, cas d'échec et contrats.
2. **Qualification pré-implémentation :** POC Keycloak non applicatif sur données synthétiques (G2), audit passif Monarque Connect G3, inventaire technique du VPS et coûts G4.
3. **G5 limité (décision propriétaire 20/12/2026, amendée le 21/12/2026)** : développement et qualification locales/CI avec données synthétiques; le déploiement mono-hôte pourra suivre après les preuves G4 applicables, G6 et le Go/No-Go production.
4. **Code Auth uniquement** : Keycloak configuré + control plane NestJS complet, tests CLI/API sans frontend, console optionnelle et clients techniques de référence.
5. **G6** : E2E du périmètre SIPER, sécurité, données synthétiques, résilience, performance et restauration ; la qualification ne dépend pas d'une intégration réelle SIPER.
6. **G7** : intégration réelle SIPER après G6. MIC et les autres consommateurs sont reportés jusqu'à validation de ce premier parcours.

## Planning
La cible du 31 janvier 2027 est remplacée comme urgence par le périmètre SIPER-first du document 18 ; elle ne vaut pas engagement de livraison. Ne pas inventer de dates intermédiaires ni pourcentages d'achèvement. Le propriétaire prévoit un second hôte en **mars 2027**. OPS-102 ne sera pas déclarée satisfaite avant mise en place et qualification de la topologie HA, mais son absence ne bloque plus à elle seule un lancement mono-hôte explicitement accepté.

## Format de reporting Codex recommandé
`REQ_ID | étape | état PLANNED/IN_PROGRESS/IMPLEMENTED/VERIFIED/BLOCKED | test ID | commit/PR | preuve | restant`; progression numérique seulement à partir des exigences mesurables, jamais pourcentage inventé.

## Décision production encore requise
Le propriétaire prévoit le second hôte en mars 2027 comme évolution recommandée. La décision mono-hôte ne prouve ni la disponibilité ni le bon fonctionnement de la topologie; G4 applicable, G5 production, G6, les sauvegardes et le Go/No-Go restent nécessaires avant comptes ou trafic réels.
