# 05 — Qualification du choix Keycloak (ADR-001) — dossier historique actualisé v0.4

**Statut actualisé (31/10/2026) :** moteur **Keycloak ADOPTÉ** par la décision normative v0.4 du 18/10/2026, mais **POC, version effective et déploiement NON QUALIFIÉS**. La grille et les critères ci-dessous sont un protocole d'évaluation historique ; l'état actuel de décision est décrit dans `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`.  
**Motif :** bénéficier d'un moteur de protocoles et de facteurs standardisés tout en conservant la maîtrise de l'hébergement et des données.  
**Base documentaire :** guides officiels Keycloak et standards listés dans `06_SOURCES.md`.

## A. Architecture adoptée, implémentation soumise à qualification

- **Keycloak** : autorité technique OIDC/OAuth, login WebAuthn/password, fédération/SSO, sessions IAM, intégrations de protocoles.
- **Monarque Auth Core (propriété du groupe)** : registres applicatifs et accès communs, liens vers systèmes métier, administration déléguée, événements, audit de gouvernance, API stables et abstraites.
- **Console Monarque** : interface destinée aux opérateurs/administrateurs applicatifs, ne donnant accès qu'aux actions autorisées ; la console native Keycloak est limitée aux mainteneurs désignés.
- **PostgreSQL et secrets** : dépendances d'infrastructure sous maîtrise opérateur ; données d'identité et gouvernance séparées au minimum logiquement et par privilèges.
- **Données métier** : demeurent dans chaque application et non dans les objets organisationnels Keycloak.

L'API de Monarque Auth ne DOIT PAS exposer directement le schéma de la base interne du moteur ni dépendre, pour ses contrats publics, de structures non stables propres à une version.

## B. Tests POC bloquants (OK/KO + preuve)

| POC | Question vérifiable | Critère de validation |
|---|---|---|
| KC-01 | Installation reproductible et configuration de production sur infrastructure cible ? | Scripts/config, sécurité reverse proxy, sauvegarde et restauration démontrées. |
| KC-02 | OIDC Discovery, `iss`, JWKS, Authorization Code + PKCE S256, sessions ? | Client de démonstration conforme + journal de traces et tests. |
| KC-03 | SSO entre deux clients Web avec séparation de leurs autorisations ? | Une authentification, puis réutilisation de session IdP sous conditions définies. |
| KC-04 | Intégration Android et desktop via navigateur externe sans secret embarqué ? | E2E sur plateformes pilotes. |
| KC-05 | Passkeys WebAuthn et mot de passe, enrollment et recovery sûrs ? | Parcours complets, anti-usurpation testée, support appareil documenté. |
| KC-06 | Email vérifié obligatoire, inscription/invitation et aucun accès avant validation ? | Compte non vérifié refusé ; preuve IdP fédéré traitée selon trust policy. |
| KC-07 | Fédération entreprise OIDC/SAML et politique de lien des comptes ? | Doublon/takeover refusé ; erreur fournisseur et rollback documentés. |
| KC-08 | Déconnexion locale, globale, back-channel et révocation observables ? | Latence mesurée, limites de révocation connues, clients compatibles recensés. |
| KC-09 | Clients M2M, séparation des audiences et contrôle fin des scopes ? | Mauvais client, mauvaise audience et grant non autorisé refusés. |
| KC-10 | Sujet *pairwise* pour partenaires compatible avec les besoins de liaison ? | Deux partenaires n'observent pas un identifiant corrélable ; mapping conservé. |
| KC-11 | Administration centrale/applicative sans permissions techniques excessives ? | Délégation testée et auditée, aucune élévation inter-client. |
| KC-12 | Cohabitation avec Monarque Connect existant et ses IDs locaux ? | Prototype contractuel non destructif, mapping et autorisation métier préservés. |
| KC-13 | Évolutivité et maintenabilité après montée de version ? | Upgrade + rollback testé avec configuration et thèmes éventuels. |
| KC-14 | Vérifiabilité des événements administratifs et synchronisation IAM-Core ? | Événements fiables ou réconciliation déterministe définie. |

## C. Points d'attention spécifiques

1. **« Organizations » Keycloak n'est pas le registre métier de Monarque Connect.** Tester l'usage du mécanisme seulement s'il représente un besoin de fédération/administration IAM ; éviter tout lien 1:1 obligatoire avec les tenants métier.
2. **Moteur et façade d'administration.** Deux consoles possédant des pouvoirs concurrents créent des risques de désynchronisation. Documenter le propriétaire de chaque opération et le circuit de réconciliation.
3. **Identités stables.** Examiner les répercussions de l'issuer, de la topologie des realms et du type de sujet public/pairwise sur les clients et migrations.
4. **Personnalisation.** Préférer configuration et APIs publiques aux extensions profondes ; suivre les coûts de maintenance et la compatibilité lors des mises à jour.
5. **Disponibilité.** Un VPS initial peut convenir selon objectifs à définir, mais sauvegarde et restauration prouvées sont essentielles avant données réelles.
6. **Licences/dépendances.** Contrôler la licence exacte, les versions maintenues, CVE et dépendances des extensions choisies au moment de l'ADR finale.

## D. Grille comparative historique (remplacée par décision du propriétaire)

| Critère | Poids proposé | Keycloak | Alternative 1 | Alternative 2 |
|---|---:|---|---|---|
| Conformité et sécurité OIDC/OAuth/WebAuthn | 25 % | Non évalué | Non évalué | Non évalué |
| Self-hosting, secret management, autonomie | 15 % | Non évalué | Non évalué | Non évalué |
| Fédération d'entreprise et SSO | 15 % | Non évalué | Non évalué | Non évalué |
| Isolation client/partenaire et sujets pairwise | 10 % | Non évalué | Non évalué | Non évalué |
| API intégration, administration déléguée | 10 % | Non évalué | Non évalué | Non évalué |
| Opérations, upgrade, backup/recovery | 15 % | Non évalué | Non évalué | Non évalué |
| Extensibilité et coût de maintenance | 10 % | Non évalué | Non évalué | Non évalué |

**Cette comparaison ne bloque plus le choix du moteur : Keycloak est adopté.** La grille reste historique ; les scénarios de POC, de sécurité et d'exploitation conditionnent son déploiement.

## E. ADR de conclusion obligatoire

L'ADR « moteur retenu » présentera : version testée, exigences satisfaites/échouées, risques résiduels acceptés, coût opérationnel, alternatives rejetées et raisons, topologie initiale, stratégie de remplacement, résultats POC et signataires. **La sélection de Keycloak n'équivaut pas à une autorisation de le déployer ou de coder.**

## F. Décision v0.4

**[VALIDÉ]** Keycloak est retenu sans fork. Candidat de version vérifié le 18/10/2026 : **26.8.1**, publication officielle du 13/10/2026 avec correctifs de sécurité. Toute version de production exige qualification actualisée. Voir `08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` et `09_CRITERES_DE_QUALIFICATION_V1.md`.
