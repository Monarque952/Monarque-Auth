# 13 — Ordre d'exécution séquentiel : Monarque Auth avant les consommateurs applicatifs

> **Amendement ultérieur :** le document 17 désigne SIPER comme premier consommateur de Monarque Auth. Les passages donnant à MIC la priorité de pilote sont remplacés par cet amendement.

**Date : 31 octobre 2026**
**Statut : DÉCISION DU PROPRIÉTAIRE — adoptée**
**Organisation réelle : un seul développeur, assisté de Codex.**

## Arbitrage

**Un seul chantier de développement applicatif actif à la fois.**

1. **Monarque Auth en premier** : finir et approuver le cahier normatif, réaliser les qualifications et le code du fournisseur d'identité et de son control plane, puis obtenir des preuves techniques de sa V1 via G6.
2. **SIPER en premier consommateur** : après G6 Auth, réaliser son intégration OIDC et sa qualification. Investment Circle vient ensuite ; ne pas ouvrir son chantier de code Rust/Leptos avant cette étape. Ses ADR, contrats API First, maquettes, tâches et études restent conservés, mais en attente.
3. **Premier consommateur applicatif** : SIPER est le premier cas réel d'intégration après G6. MIC devient un consommateur ultérieur. Cette désignation **n'impose pas de développement parallèle**.
4. **Aucune réécriture de l'authentification dans MIC** : il consommera Monarque Auth par OIDC/OAuth avec permissions métiers locales et `OWNER` propre au cercle.
5. **Aucun code de financement dans MIC** ; cette décision ne modifie pas son périmètre juridique.

## Parcours du développeur unique

### Phase A — Spécification complète de Monarque Auth
- Relire les décisions v0.4, l'amendement pilote MIC et la ratification Keycloak + NestJS/TypeScript.
- Compléter les chapitres 00–27, modèles d'identités/données, protocoles, menaces, contrat d'intégration et procédures de reprise.
- Exécuter et documenter les gates G0–G4 (y compris POC Keycloak) **sans déclarer acquise une preuve non produite**.
- Obtenir le feu vert explicite G5 conformément à `AGENTS.md` avant d'implémenter du code applicatif.

### Phase B — Première livraison Monarque Auth SIPER-first
- Moteur IAM **Keycloak** adopté, control plane **TypeScript/NestJS** séparé et base PostgreSQL dédiée.
- Clients/tests de référence correspondant au client SIPER réellement retenu; aucun support natif, desktop ou M2M n'est présumé.
- Implémenter les comptes globaux, facteurs/récupération nécessaires, SSO OIDC, gouvernance SIPER, audit, maintenance et API Full nécessaires au contrat approuvé. Délégations génériques et fédération attendent une décision de portée ultérieure.
- Tester la sécurité, l'infrastructure, sauvegarde/restauration, résilience et dégradation ; mesurer les objectifs d'exploitation.
- **G6** : qualification technique avec preuves de test SIPER-first indépendantes du déploiement réel SIPER. Pas d'affirmation de « prêt pour le pilote » sans satisfaction des critères.

Les fonctions et intégrations universelles non nécessaires au premier parcours SIPER constituent une extension ultérieure; elles ne sont pas une condition de cette livraison initiale.

### Phase C — Investment Circle, après G6 Auth
- Débloquer les issues de développement MIC **seulement après** clôture validée des prérequis Auth et disponibilité du contrat OIDC de référence.
- Construire `mic-api` Rust/Axum headless, `mic-worker` et `mic-web` Leptos BFF indépendants, comme déjà architecturés.
- Le séquencement MIC initial a été remplacé par les décisions 17–18 : SIPER devient le premier pilote réel G7 après G6 ; MIC est reporté jusqu'à validation du parcours SIPER.
- Le choix des technologies ne change pas : **Keycloak + NestJS/TypeScript pour Auth ; Rust pour MIC**.

## Discipline de travail avec Codex
- À chaque étape : tâche GitHub traçable, état prévu/réalisé/testé, critères de sortie binaires, preuves CI et liens commit/PR.
- Ne pas confondre « une étape documentaire terminée » avec « une application fonctionnelle ».
- Ne pas lancer de modifications de code dans MIC par commodité pendant la réalisation Auth.
- Les besoins d'intégration de MIC peuvent être **lus** pour vérifier le contrat Auth, mais toute adaptation est documentée côté Auth en attendant la Phase C.
- Ne pas installer/qualifier Auth comme « production multi-app » sur le seul KVM2 déjà partagé sans vérifier l'exigence OPS-102 et les tests de disponibilité ; aucune infrastructure ni résultat ne sont supposés opérationnels.

## Relations entre décisions
- Le nouvel ordre **remplace** toutes les recommandations précédentes de développement *en parallèle*.
- Il ne change pas ADR Auth ARCH-001/002 ni la ratification `docs/12_RATIFICATION_STACK_TECHNIQUE_2026-10-31.md`. La nomination de MIC comme premier pilote G7 a depuis été remplacée par les décisions 17–18.
- Il ne change pas les ADR MIC 017–020 ; seul le **calendrier d'exécution** est modifié.
- Les enjeux réglementaires sont suivis séparément de l'ingénierie ; cette feuille de route ne certifie pas un déploiement légal.
