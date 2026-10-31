# 16 — Jalons G0–G7 et cible du 31 janvier 2027

**Date de référence** : 31 octobre 2026. **Objectif utilisateur** : V1 Auth avant le 31/01/2027, un développeur avec Codex. Ce calendrier est une ambition, **non un engagement de conformité, de performance ou de livraison**.

| Gate | Livrable / preuve | État au 31/10/2026 |
|---|---|---|
| G0 | cohérence de toutes décisions, registre ADR | PARTIEL — complété par 14–16, vérification finale à réaliser |
| G1 | 28 chapitres normatifs, matrices tests/flux/erreurs, approbation écrite | EN COURS — rédaction documentaire, pas encore approuvée |
| G2 | POC Keycloak reproductible, protocole, WebAuthn, pairwise, fédération, mises à niveau | NON EXÉCUTÉ |
| G3 | inventaire/document de compatibilité Monarque Connect, **sans modifier son code** | NON EXÉCUTÉ |
| G4 | inventaire VPS, coût, risques, backup, sécurité, domaines, topologie, modèles d'accès | NON EXÉCUTÉ |
| G5 | approbation propriétaire explicite, plan Codex, CI, exigences et go/no-go de développement | **NON AUTORISÉ** |
| G6 | V1 Auth construite, tests indépendants MIC, preuve SSO/Web/mobile/M2M + restore | NON EXÉCUTÉ |
| G7 | intégration réelle MIC après G6 et après code MIC | DIFFÉRÉ |

## Ordre de travail recommandé
1. **Conception :** chapitres 00–27, registre normatif, cas d'échec et contrats.
2. **Qualification pré-implémentation :** POC Keycloak non applicatif sur données synthétiques (G2), audit passif Monarque Connect G3, inventaire technique du VPS et coûts G4.
3. **Décision G5** : propriétaire confirme par écrit le début de développement après revue des résultats, points ouverts et risques; ne pas obtenir automatiquement G5 par conversation.
4. **Code Auth uniquement** : Keycloak configuré + control plane NestJS complet, tests CLI/API sans frontend, console optionnelle et clients techniques de référence.
5. **G6** : E2E, sécurité, données, résilience, performance, tests multi-apps de référence indépendants MIC.
6. **MIC** ne commence qu'après G6, conformément au document 13, puis pilote G7.

## Planning
Ne pas inventer de dates intermédiaires ni pourcentages d'achèvement. La cible de fin janvier nécessite de mesurer volume de travail, obstacles G2–G4, équipement et performance du VPS existant. Les serveurs additionnels sont prévus seulement **à partir de mars 2027** : par conséquent les objectifs de haute disponibilité multi-hôtes OPS-102 **ne peuvent pas être déclarés démontrés au 31 janvier** avec les seules ressources annoncées.

## Format de reporting Codex recommandé
`REQ_ID | étape | état PLANNED/IN_PROGRESS/IMPLEMENTED/VERIFIED/BLOCKED | test ID | commit/PR | preuve | restant`; progression numérique seulement à partir des exigences mesurables, jamais pourcentage inventé.

## Décision encore requise
Confirmer ultérieurement, explicitement, s'il faut une dérogation interne temporaire OPS-102 pour la mise en service à comptes réels avant mars. La contrainte de calendrier ne vaut pas cette autorisation.
