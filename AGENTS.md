# AGENTS.md — Monarque Auth

## Ordre de développement imposé

- **Projet actif : Monarque Auth uniquement**. Le propriétaire travaille seul avec Codex et a expressément exclu toute implémentation en parallèle d'Investment Circle.
- Après les prérequis documentaires et techniques G0–G5, concentrer les livraisons de code sur la V1 **complète** Monarque Auth (Keycloak + NestJS/TypeScript), puis qualification G6.
- Aucun code MIC (Rust/Axum/Leptos) avant qualification G6. Les éventuels clients OIDC de référence destinés aux tests G6 appartiennent aux tests **Monarque Auth**, pas au produit MIC.
- Ensuite seulement, commencer le développement MIC et le pilote G7 selon `docs/13_PRIORITE_SEQUENTIELLE_MONARQUE_AUTH_AVANT_MIC.md`.
- Ne jamais qualifier Auth de « terminé » sur la seule base d'une spécification ou d'un build.

## Statut et autorité des décisions

- Ce dépôt est en **phase de spécification**. Aucun code applicatif, infrastructure exécutable, dépendance ni configuration de production ne DOIT être ajouté avant **un feu vert explicite du propriétaire** après validation du cahier d'architecture.
- Lire d'abord `README.md`, puis **`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md` et l'amendement `docs/11_AMENDEMENT_G7_PILOTE_MIC.md`**, puis `docs/01_CADRAGE_NORMATIF.md`, `docs/02_STRUCTURE_CAHIER_ARCHITECTURE.md`, `docs/03_RISQUES_ET_GATES.md` et les autres documents pertinents.
- Ne pas transformer un statut `[PROPOSÉ]` ou `[OUVERT]` en `[VALIDÉ]` sans confirmation explicite. Ne pas présenter des exigences prévues comme des fonctionnalités livrées.
- Les documents de cadrage sont **une base préliminaire**, pas encore les 28 chapitres définitifs ni une preuve de conformité technique ou juridique.

## Frontières non négociables

- Monarque Auth possède le **compte global et l'authentification commune** ; chaque application conserve les organisations métier, profils contextuels, appartenances, ressources et permissions fines.
- Les applications futures qui nécessitent une identité doivent pouvoir intégrer nativement Monarque Auth, sans créer leur propre autorité concurrente des mots de passe et du SSO.
- Le nom d'utilisateur et l'email ne sont **pas** des identifiants immuables d'interconnexion. Les sujets `pairwise` partenaires et la correspondance `(issuer, subject)` sont retenus selon `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` ; leur comportement doit être validé par tests.
- **Keycloak est retenu par décision explicite du propriétaire (v0.4), mais aucun logiciel n'est encore installé ou qualifié.** Les contrats restent indépendants du schéma interne Keycloak.
- Pour les comptes humains locaux de V1, **une adresse email vérifiée est obligatoire**. La gestion des comptes fédérés, de leur confiance et des preuves de vérification reste à spécifier.
- **Monarque Connect est un cas d'étude**, sans migration autorisée. **Premier pilote réel G7 désigné : MonarQue Investment Circle**, après qualification technique G6 de Monarque Auth. Sa documentation et son développement peuvent précéder Auth V1; l'ancienne règle chronologique « projet créé après Auth V1 » est remplacée expressément par `docs/11_AMENDEMENT_G7_PILOTE_MIC.md`. Les tests internes G6 restent obligatoires avant G7.
- Pour MIC, voir `docs/10_INTEGRATION_MONARQUE_INVESTMENT_CIRCLE.md`. Aucun login, passkey ou password MIC local ; MIC conserve rôles OWNER et ACL métier; `OWNER` n'est pas `realm-admin`.
- Pour THYSLO, la séparation compte adulte global / profils enfant applicatifs est requise en conception ; aucune collecte réelle de données de mineurs sans validation préalable.

## Exigences de travail documentaire

- Toute exigence normative doit posséder un ID stable, son statut de décision, sa source ou justification, ses critères de test et son chapitre de référence.
- Utiliser des ADR pour toute décision significative (moteur IAM, source de vérité des identités, sessions, révocation, intégrations, disponibilité, confidentialité).
- Documenter les échecs et modes dégradés autant que les flux nominaux : abus, refus d'autorisation, cross-tenant, replay, vol de session, panne IAM, restauration et rollback.
- Ne pas mettre de secrets, mots de passe, jetons, identifiants réels ou données personnelles dans le dépôt.
- Toute modification doit préserver la cohérence entre `README.md`, les documents de cadrage et les registres de décisions. Les sources externes peuvent évoluer ; figer une version de référence quand une vérification de conformité est lancée.
- Ne pas modifier les dépôts Monarque Connect, THYSLO ou d'autres produits au nom d'une intégration sans une autorisation explicite.

## Contrôle de sortie

Un passage à l'implémentation requiert : cahier d'architecture approuvé, décisions bloquantes levées, matrice de risques acceptée, contrats protocolaires, sécurité, restauration, compatibilité et critères Go/No-Go explicites. Aucune conclusion de test ne peut être déclarée sans preuve produite.
