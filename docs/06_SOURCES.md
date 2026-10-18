# 06 — Sources et traçabilité documentaire

Sources primaires consultées pour la présente conception. Les propositions normatives sont des **choix architecturaux** issus de ces références et des décisions du propriétaire ; elles ne prétendent pas constituer une certification formelle aux standards.

## Standards et guides faisant autorité

1. **IETF — RFC 9700, Best Current Practice for OAuth 2.0 Security (2025)** : https://www.rfc-editor.org/info/rfc9700/  
   URI exactes, PKCE, sécurité des grants, protection contre les substitutions et replay.
2. **IETF — RFC 8252, OAuth 2.0 for Native Apps (2017)** : https://www.rfc-editor.org/info/rfc8252/  
   Navigateur externe, clients publics et PKCE pour applications natives.
3. **IETF — RFC 8725, JSON Web Token Best Current Practices (2020)** : https://www.rfc-editor.org/info/rfc8725/  
   Validation des signatures, algorithmes, issuer et audience.
4. **OpenID Foundation — OpenID Connect Core 1.0, errata set 2 (2023)** : https://openid.net/specs/openid-connect-core-1_0.html  
   `issuer`, `subject`, SSO, ID Tokens, sujets `pairwise`/`public`.
5. **OpenID Foundation — Back-Channel Logout 1.0 (2023)** : https://openid.net/specs/openid-connect-backchannel-1_0.html  
   Notification de déconnexion inter-applications via back-channel.
6. **NIST — SP 800-63B-4, Authenticators** : https://pages.nist.gov/800-63-4/sp800-63b/authenticators/  
   Authentificateurs et résistance au phishing ; les OTP manuels n'offrent pas cette dernière.
7. **OWASP — Application Security Verification Standard 5.0.0** : https://github.com/OWASP/ASVS/tree/master/5.0  
   Référentiel de tests applicatifs, y compris journalisation et contrôle des accès.
8. **Keycloak — Server Administration Guide (version documentée 26.5.7)** : https://www.keycloak.org/docs/26.5.7/server_admin/index.html  
   Capacités OIDC, SSO, LDAP, MFA, fédération et administration. Il ne s'agit pas d'une version fixée pour le projet.
9. **Keycloak — Configuring for Production** : https://www.keycloak.org/server/configuration-production  
   Exigences production et précautions reverse proxy.

## Dépôts GitHub existants du propriétaire — consultés par connexion GitHub

10. **Monarque Connect, API actuelle** : https://github.com/jupi-z/Monarque-Connect/blob/main/src/auth/auth.controller.ts
11. **Monarque Connect, service d'identité et sessions** : https://github.com/jupi-z/Monarque-Connect/blob/main/src/auth/auth.service.ts
12. **Monarque Connect, signatures et claims JWT** : https://github.com/jupi-z/Monarque-Connect/blob/main/src/auth/token.service.ts
13. **Monarque Connect, garde d'authentification avec session PostgreSQL** : https://github.com/jupi-z/Monarque-Connect/blob/main/src/auth/auth.guard.ts
14. **Monarque Connect, conception Identity & Tenancy** : https://github.com/jupi-z/Monarque-Connect/blob/main/Docs/superpowers/specs/2026-10-08-phase-1-identity-tenancy-design.md
15. **Monarque Connect, isolation tenant et établissement** : https://github.com/jupi-z/Monarque-Connect/blob/main/Docs/09_TENANCY_ISOLATION.md
16. **Monarque Connect, spécification Phase 1** : https://github.com/jupi-z/Monarque-Connect/blob/main/Docs/54_PHASE1_IDENTITY_TENANCY_EXECUTION_SPEC.md
17. **Monarque Connect, exigences traçables** : https://github.com/jupi-z/Monarque-Connect/blob/main/Docs/27_REQUIREMENTS_TRACEABILITY.md
18. **xShop, choix identité locale à considérer lors d'une future intégration** : https://github.com/jupi-z/xShop/blob/main/docs/architecture/AUTH-NO-SMS.md

## Limites explicites

- Les branches `main` des dépôts peuvent changer après la revue ; figer des commits au moment de lancer un POC ou une migration.
- La lecture GitHub n'équivaut pas à la compilation, au test du code ou à un audit de sécurité indépendant.
- Une donnée réglementaire internationale/RDC n'a pas été vérifiée pour permettre une conclusion de conformité ; revue juridique à prévoir séparément.
- Aucun benchmark de charge Keycloak, essai de fédération ni preuve opérationnelle de restauration n'a été réalisé à ce stade.

## Projet futur à intégrer — THYSLO (GitHub privé consulté)

19. **THYSLO, README et statut phase 0 :** https://github.com/jupi-z/THYSLO/blob/main/README.md  
    Android Kotlin, Web Next.js, API FastAPI ; squelette API présent, clients non initialisés selon le README.
20. **THYSLO, architecture :** https://github.com/jupi-z/THYSLO/blob/main/docs/architecture/overview.md  
    Frontières entre API, IAM, règles métier/consentements et profils.
21. **THYSLO, sécurité des enfants :** https://github.com/jupi-z/THYSLO/blob/main/docs/safety/child-safety.md  
    Profil enfant sous compte adulte responsable, minimalisation des données et révision juridique préalable.
22. **THYSLO, spécifications V1 :** https://github.com/jupi-z/THYSLO/blob/main/docs/releases/V1.md  
    Compte parent, profils pseudonymisés, consentement, suppression et tests avant pilote mineur.
23. **IETF RFC 8252 — OAuth 2.0 for Native Apps :** https://www.rfc-editor.org/info/rfc8252/  
    Navigateur système/externe et PKCE pour clients publics natifs.
24. **OpenID Foundation — OpenID Connect Discovery 1.0 :** https://openid.net/specs/openid-connect-discovery-1_0.html  
    Configuration découverte du fournisseur OIDC ; contrat neutre quant au moteur IAM.

## Références complémentaires — décision v0.4

- Keycloak 26.8.1 (13 octobre 2026), correctifs de sécurité : https://www.keycloak.org/2026/10/keycloak-2681-released
- Keycloak configuration production : https://www.keycloak.org/server/configuration-production
- Keycloak proxy : https://www.keycloak.org/server/reverseproxy
- Keycloak cluster/caches : https://www.keycloak.org/server/caching
- Keycloak supported configurations : https://www.keycloak.org/server/supported-configurations
- Keycloak dimensions et benchmark : https://www.keycloak.org/high-availability/single-cluster/concepts-memory-and-cpu-sizing
- OAuth 2.0 Best Current Practice (IETF RFC 9700) : https://www.rfc-editor.org/info/rfc9700
- OAuth 2.0 Native Apps (IETF RFC 8252) : https://www.rfc-editor.org/info/rfc8252
- OAuth 2.0 Browser-Based Apps (IETF RFC 10017) : https://www.rfc-editor.org/info/rfc10017
- Keycloak mapper pairwise : https://www.keycloak.org/docs-api/latest/javadocs/org/keycloak/protocol/oidc/mappers/SHA256PairwiseSubMapper.html
