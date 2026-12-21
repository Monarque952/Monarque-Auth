# AGENTS.md — Monarque Auth

## Ordre de développement imposé

- **Projet actif : Monarque Auth uniquement**. Le propriétaire travaille seul avec Codex et a expressément exclu toute implémentation en parallèle d'Investment Circle.
- Après les prérequis documentaires et techniques G0–G5, concentrer les livraisons de code sur la première livraison Monarque Auth **centrée sur SIPER** (Keycloak + NestJS/TypeScript), puis qualification G6 sur le contrat SIPER. La décision `docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md` reporte les intégrations générales non nécessaires à SIPER.
- Aucun code MIC (Rust/Axum/Leptos) avant qualification G6. Les éventuels clients OIDC de référence destinés aux tests G6 appartiennent aux tests **Monarque Auth**, pas au produit MIC.
- Après G6, SIPER est le premier consommateur réel. Investment Circle et les autres produits ne viennent qu'après validation du parcours SIPER ; ne pas développer MIC en parallèle.
- Ne jamais qualifier Auth de « terminé » sur la seule base d'une spécification ou d'un build.

## Statut et autorité des décisions

- Ce dépôt est en **phase de spécification**. Aucun code applicatif, infrastructure exécutable, dépendance ni configuration de production ne DOIT être ajouté avant **un feu vert explicite du propriétaire** après validation du cahier d'architecture.
- Lire d'abord `README.md`, puis **`docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `docs/09_CRITERES_DE_QUALIFICATION_V1.md` et l'amendement `docs/11_AMENDEMENT_G7_PILOTE_MIC.md`**, puis `docs/01_CADRAGE_NORMATIF.md`, `docs/02_STRUCTURE_CAHIER_ARCHITECTURE.md`, `docs/03_RISQUES_ET_GATES.md` et les autres documents pertinents.
- Ne pas transformer un statut `[PROPOSÉ]` ou `[OUVERT]` en `[VALIDÉ]` sans confirmation explicite. Ne pas présenter des exigences prévues comme des fonctionnalités livrées.
- La baseline SIPER-first des 28 chapitres et contrats candidats a été approuvée en G1 le 19/12/2026. Les extensions hors périmètre restent proposées/reportées; cette approbation n'est ni une preuve d'implémentation, ni une qualification technique ou juridique, ni un feu vert G5.

## Priorités normatives Full API et G5

- **Dernière décision du propriétaire (31/10/2026)** : Full API obligatoire, aucune dépendance fonctionnelle du control plane NestJS à la console Next.js ; la console est un client. Toutes les opérations V1 administratives doivent être disponibles via API protégée, dans les limites RBAC et MFA, et testées sans frontend. Les protocoles Keycloak et le parcours de login humain restent distincts.
- **Lire `docs/normatif-v1/README.md` et les 28 chapitres**, les annexes A/B/C et les décisions `docs/14_...`, `15_...`, `16_...` avant toute implémentation.
- Le propriétaire a explicitement approuvé le cahier G1 SIPER-first le 19/12/2026. Cette approbation couvre la baseline SIPER et les contrats proposés de cette portée; les extensions hors périmètre restent proposées/reportées et aucun élément n'est VERIFIED par le texte seul. `docs/normatif-v1/contracts/` contient le contrat OpenAPI 3.1 et le schéma SQL candidat approuvés comme conception, pas comme implémentation.
- Le serveur initial est un **VPS Debian KVM2 Hostinger partagé avec HappiGuest et les sites du groupe**; ne rien installer/redémarrer à l'aveugle; zéro nouveau serveur payé avant **mars 2027**, budget additionnel <100 USD/mois.
- **OPS-102 non rempli** par un seul hôte. Le propriétaire a explicitement autorisé le déploiement mono-hôte le 21/12/2026 : OPS-102 est un risque accepté et une évolution future fortement recommandée, mais ne constitue plus une condition absolue ni un blocage de production à elle seule. Documenter le risque, l'absence de HA/SLA et les mesures compensatoires dans le Go/No-Go.
- **31 janvier 2027** était une cible non garantie ; le recentrage SIPER-first du 19/12/2026 la remplace comme urgence. Ne pas déclarer une plateforme supportée sans essais représentatifs du parcours livré.
- **AUCUN CODE APPLICATIF AVANT G5**, ni dans Auth ni dans MIC. POC technique G2 documentaire/expérimental autorisé selon procédure des gates, avec comptes fictifs.
- La carte blanche du 19/12/2026 autorise le travail de cadrage SIPER-first et l'application de la licence du dépôt SIPER à Monarque Auth ; elle ne ferme pas G0–G4 et ne remplace pas le feu vert G5 requis avant le code applicatif.
- Pour atteindre G5 production, clore les exigences G0–G4 applicables sur preuves, faire accepter la matrice de risques et consigner un Go/No-Go séparé. La décision mono-hôte du 21/12/2026 lève le caractère bloquant d'OPS-102 uniquement ; elle ne lève aucun autre blocage de sécurité, exploitation, conformité ou qualification.
- **Décision propriétaire du 20/12/2026 : G5 limité APPROUVÉ pour rendre Auth fonctionnel en développement/CI avant mars 2027**, uniquement local/CI et avec données synthétiques. Cette portée est étendue par la décision du 21/12/2026 : un déploiement mono-hôte pourra être autorisé après les autres preuves et le Go/No-Go production ; aucune donnée RH ou intégration SIPER réelle n'est autorisée avant G6 et les décisions applicables.
- Le propriétaire prévoit un second hôte en mars 2027. OPS-102 reste non satisfaite et recommandée comme évolution HA, mais ne bloque plus à elle seule G4/G5 production. G6 reste requis avant SIPER réel.

## Frontières non négociables

- Monarque Auth possède le **compte global et l'authentification commune** ; chaque application conserve les organisations métier, profils contextuels, appartenances, ressources et permissions fines.
- Les applications futures qui nécessitent une identité doivent pouvoir intégrer nativement Monarque Auth, sans créer leur propre autorité concurrente des mots de passe et du SSO.
- Le nom d'utilisateur et l'email ne sont **pas** des identifiants immuables d'interconnexion. Les sujets `pairwise` partenaires et la correspondance `(issuer, subject)` sont retenus selon `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` ; leur comportement doit être validé par tests.
- **Keycloak est retenu par décision explicite du propriétaire (v0.4), mais aucun logiciel n'est encore installé ou qualifié.** Les contrats restent indépendants du schéma interne Keycloak.
- Pour les comptes humains locaux de V1, **une adresse email vérifiée est obligatoire**. La gestion des comptes fédérés, de leur confiance et des preuves de vérification reste à spécifier.
- **Monarque Connect est un cas d'étude**, sans migration autorisée. **SIPER est le premier consommateur applicatif**, après qualification technique G6 de Monarque Auth. La livraison initiale Auth est bornée aux besoins SIPER par `docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md` ; les capacités générales sont reportées.
- Pour SIPER, voir `docs/17_PRIORITE_SIPER_PREMIER_CONSOMMATEUR.md`. Pour MIC, voir `docs/10_INTEGRATION_MONARQUE_INVESTMENT_CIRCLE.md`. Aucun login, passkey ou password MIC local ; MIC conserve rôles OWNER et ACL métier; `OWNER` n'est pas `realm-admin`.
- Pour THYSLO, la séparation compte adulte global / profils enfant applicatifs est requise en conception ; aucune collecte réelle de données de mineurs sans validation préalable.

## Exigences de travail documentaire

- Toute exigence normative doit posséder un ID stable, son statut de décision, sa source ou justification, ses critères de test et son chapitre de référence.
- Utiliser des ADR pour toute décision significative (moteur IAM, source de vérité des identités, sessions, révocation, intégrations, disponibilité, confidentialité).
- Documenter les échecs et modes dégradés autant que les flux nominaux : abus, refus d'autorisation, cross-tenant, replay, vol de session, panne IAM, restauration et rollback.
- Ne pas mettre de secrets, mots de passe, jetons, identifiants réels ou données personnelles dans le dépôt.
- Toute modification doit préserver la cohérence entre `README.md`, les documents de cadrage et les registres de décisions. Les sources externes peuvent évoluer ; figer une version de référence quand une vérification de conformité est lancée.
- La licence du dépôt est définie par `LICENSE`, identique en termes à la licence source-available SIPER. Toute autorisation d'utilisation, test, intégration ou déploiement du logiciel SIPER doit être écrite et distincte.
- Ne pas modifier les dépôts Monarque Connect, THYSLO ou d'autres produits au nom d'une intégration sans une autorisation explicite.

## Règle absolue de cycle de vie des branches

- Dès qu'une branche de travail est fusionnée et n'est plus nécessaire, supprimer la branche distante et sa copie locale. La suppression fait partie de la clôture obligatoire de la fusion et ne doit pas être oubliée.
- Ne jamais supprimer une branche qui n'est pas fusionnée ou qui porte encore du travail nécessaire ; vérifier l'état de fusion avant toute suppression.
- Après chaque fusion : vérifier le SHA fusionné, la CI post-merge et le résultat sur `main`, puis supprimer la branche distante et locale si elle n'a plus de travail utile. Ne pas supprimer une branche non fusionnée ou historique explicitement conservée.

## Contrôle de sortie

Un passage à l'implémentation requiert : cahier d'architecture approuvé, décisions bloquantes levées, matrice de risques acceptée, contrats protocolaires, sécurité, restauration, compatibilité et critères Go/No-Go explicites. Aucune conclusion de test ne peut être déclarée sans preuve produite.
