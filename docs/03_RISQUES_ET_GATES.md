# 03 — Registre des risques, tensions et conditions de passage

**Version :** 0.4 / 18 octobre 2026.  
**Statut :** risques identifiés par analyse architecturale ; criticités qualitatives provisoires, à confirmer par threat modeling et inventaire opérationnel.

## A. Risques résiduels prioritaires

| ID | Niveau indicatif | Risque | Prévention / décision attendue | Critère de sortie |
|---|---|---|---|---|
| R-01 | Critique | **Prise de contrôle de compte** par liaison de fédération ou récupération email | Politique de trust IdP, confirmation de possession, réauthentification forte et notifications | Scénarios takeover refusés en tests |
| R-02 | Critique | **Deux autorités d'authentification** lors de l'intégration Monarque Connect | Plan d'issuer migration, mapping d'IDs et sessions, audience séparée, stratégie dual-issuer bornée | E2E ancien/nouveau + rollback documenté |
| R-03 | Critique | **Confusion SSO et autorisation** : accès cross-tenant après connexion | Contrats de contexte explicite, deny-by-default, autorisations recalculées dans chaque application | Tests inter-tenant/établissement négatifs réussis |
| R-04 | Élevé | **Point de défaillance central** VPS/IdP et interruption de toutes les connexions | Sauvegardes testées, alerting, plan de reprise, modes de dégradation documentés | RPO/RTO approuvés + restauration vérifiée |
| R-05 | Élevé | **Fuite de données par partenaires** et corrélation trans-app | Claims minimaux, mapping `iss/sub`, sujets pairwise lorsque applicable, enregistrement contrôlé | Revue de confidentialité et tests claims |
| R-06 | Élevé | **Révocation tardive** des jetons/permissions après suspension | Sessions invalidées, durées et contrôle des jetons, back-channel/introspection selon criticité | Bornes de révocation testées et explicites |
| R-07 | Élevé | **Déploiement Keycloak fragile** ou mise à niveau cassant l'IAM | POC, versions maintenues, configuration reproductible, procédures rollback | Test de mise à niveau sur clone + reprise |
| R-08 | Élevé | **Identifiant instable** en cas de remplacement du moteur ou de sujet pairwise | ID métier interne indépendant et table de liaisons `(issuer, sub)` | Simulation migration moteur sans changement d'identité métier |
| R-09 | Élevé | **Compromission de la console centrale** et privilèges trans-app | MFA résistante au phishing, restriction réseau, RBAC strict, audit et comptes secours | Tests séparation devoirs / élévation |
| R-10 | Moyen/Élevé | **Conflit V1 email obligatoire** et parcours sans email/partenaire | Définir mode de provisioning, source de preuve de vérification, traitement des exceptions | Parcours nominal et fédéré spécifiés |
| R-11 | Moyen/Élevé | **SSO annoncé comme transparent sur tous appareils** | Définir les supports compatibles et l'expérience réelle par client | Matrice UX mobile/Web/desktop validée |
| R-12 | Moyen/Élevé | **Applications hors ligne** perturbées par contrôle central obligatoire | Définir validité locale limitée, resync et interdiction des décisions critiques non réconciliables | Scénarios offline et révocation testés |
| R-13 | Moyen/Élevé | **Fuite de secrets** dans logs, backups ou configuration | Isolation, chiffrement, moindre privilège, redaction, rotation | Tests d'absence de secrets + audit |
| R-14 | Moyen/Élevé | **Exigences juridiques inconnues** (RDC, partenaires internationaux, résidence, durée) | Cartographie pays/catégories, consultation juridique | Avis et politiques validés avant production réelle |
| R-15 | Moyen | **Double console Keycloak/Monarque Auth** et divergence administrative | Documenter domaine d'autorité ; console Monarque comme façade contrôlée ou séparation explicite | Catalogue d'opérations + test de cohérence |
| R-16 | Moyen | **Explosion de scope** par support intégral de tous les clients en V1 | Distinguer compatibilité architecturale et certification par pilote | Critères de V1, release gates et exclusions validés |

## B. Contradictions apparentes et arbitrages

1. **Compte utilisable avec email ou téléphone, mais email obligatoire en V1.** Résolution [VALIDÉ] : email vérifié obligatoire en V1 pour les comptes humains ; téléphone optionnel. Le parcours « téléphone sans email » est hors V1 sauf nouvelle décision.
2. **SSO universel / appareils séparés.** Résolution proposée : SSO via session IdP disponible à un navigateur et à ses capacités de partage, pas une connexion magique inter-appareils.
3. **Organisations Keycloak / organisations métiers applicatives.** Résolution [VALIDÉ] : Keycloak, s'il est retenu, peut représenter des contextes IAM seulement ; interdiction d'en faire tacitement la source de vérité des organisations métier.
4. **Access token valide / membership supprimée.** Résolution proposée : recalcul de l'autorisation métier actuelle par l'application, avec politique de cache/révocation bornée et deny-by-default pour contrôle critique.
5. **Résilience progressive / sécurité non négociable.** Résolution proposée : la redondance peut être graduelle, mais restauration, restriction réseau, patching, supervision minimale et réponse aux incidents sont des prérequis de production.

## C. Gates séquentielles avant exécution

- **G0 — Cadrage approuvé :** ADR validées, périmètre V1 explicite, conflits et besoins partenaires identifiés.
- **G1 — Spécifications approuvées :** cahier chapitres 00–27 rempli, modèles de données, contrats et flux de sécurité complets.
- **G2 — Qualification du moteur retenu :** Keycloak est adopté ; version corrigée, profils OIDC/WebAuthn, pairwise, fédération, backup, topologie et compatibilité soumis à POC mesurés.
- **G3 — Étude Monarque Connect :** inventaire des auth endpoints, tokens, permissions et plan de transition signé.
- **G4 — Préparation sécurité/exploitation :** threat model, secrets, sauvegarde-restauration, logs/audit, runbooks, juridictions et indicateurs déterminés.
- **G5 — Autorisation de développement :** dossier complet approuvé ; à partir d'ici seulement débute une feuille de route d'implémentation incrémentale.

Le premier acte de développement ne peut pas remplacer la validation des gates par une décision implicite de l'équipe technique.

## D. Paramètres qui restent sans valeur confirmée

Aucun chiffre ne doit être inventé pour : SLA/SLO, RTO/RPO, nombre de comptes, débit de connexion, coût VPS, taille des bases, TTL d'access/refresh tokens, délai de conservation des logs, délai de propagation de révocation, droits des partenaires, taux de verrouillage ou seuil de risque MFA. Ils seront fixés par ADR et mesures/contraintes réelles.

## E. Complément V0.3 — nouveau parcours d'intégration

| ID | Niveau indicatif | Risque nouveau | Contrôle à documenter | Preuve requise |
|---|---|---|---|---|
| R-17 | Élevé | Une nouvelle app recrée une base mot de passe ou un second IdP « temporaire » | Contrat OIDC natif et prohibition des credentials globaux dans l'app | Revue d'architecture et recherche de credentials locaux |
| R-18 | Élevé | La V1 est proclamée prête sans tests en attendant le projet pilote futur | Certification technique sur clients de référence avant V1 ; pilote terrain ensuite | PV de tests internes V1 puis PV pilote post-V1 séparé |
| R-19 | Critique si mineurs réels | Confusion identité du parent / profil enfant et exposition trans-app des données enfants | Consentement et relation parent/enfant THYSLO, profil pseudonymisé local, contrôles serveur | Tests parent non autorisé, retrait consentement, suppression, confidentialité et revue juridique |
| R-20 | Moyen/Élevé | L'onboarding des nouveaux clients est mal sécurisé ou dérive entre plateformes | Profils de clients prédéfinis, validation redirect URI, PKCE, audiences, secrets adaptés | Tests web / mobile / desktop / M2M et tests de mauvaise configuration |

**Révision des jalons :** les gates G0–G5 demeurent les étapes de conception et d'autorisation du développement. Ajouter **G6 — Qualification Monarque Auth V1 sur clients techniques de référence**, avant toute proclamation de disponibilité pour intégration réelle, puis **G7 — Pilote réel avec MonarQue Investment Circle** après qualification G6, avec retours, sécurité, performances et validation réelle des contrats ; la condition chronologique antérieure est amendée explicitement par `docs/11_AMENDEMENT_G7_PILOTE_MIC.md`. G7 ne remplace **aucun** test de G6.

**THYSLO :** ce projet est documenté en phase 0 avec une structure API ; ce n'est ni une application achevée, ni le projet pilote désigné. Ses règles de sécurité enfance exigent une séparation des comptes adultes et profils mineurs. La conformité pour données réelles de mineurs n'est pas présumée.

## F. Résolutions v0.4 et risques non supprimés

La délégation technique a permis d'adopter les décisions détaillées dans `08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` et les gates de `09_CRITERES_DE_QUALIFICATION_V1.md`. Cela clôt le choix **Keycloak** mais **ne clôt pas les risques** R-01 à R-20 : leur vérification requiert des tests, chiffres mesurés, validation juridique et revue de sécurité. Objectifs adoptés pour la production : disponibilité 99,9 % mensuelle, RPO <= 15 min et RTO <= 60 min, **non prouvés** à ce stade ; aucune garantie ne peut être annoncée avant test représentatif.
