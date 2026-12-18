# 11 — Amendement explicite du premier pilote réel G7

**Date : 31 octobre 2026**
**Autorité : décision historique du propriétaire de Monarque Group.** La priorité de MIC comme première intégration est remplacée par le document 17 du 18 décembre 2026, qui désigne SIPER.

## Décision antérieure
`GF-DEC-03` et `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md` prévoyaient que le premier pilote réel de Monarque Auth serait « une nouvelle application créée après la V1 de Monarque Auth ».

## Motif de l'amendement
Le projet **MonarQue Investment Circle** existe déjà comme **dépôt de spécifications**, mais aucun portail complet ni intégration Auth réelle n'a été livré au moment de la décision. Il est une **application greenfield**, nouvelle techniquement, à périmètre fermé et à droits limités. L'imposer comme premier pilote réel respecte l'objectif de minimiser les risques, tout en remplaçant explicitement la condition purement **chronologique** « projet créé après la V1 Auth ».

## Nouvelle décision adoptée [VALIDÉE]
- MIC est un consommateur ultérieur de Monarque Auth, sous réserve de réaliser d'abord intégralement la qualification G6.
- Le dépôt / cadrage MIC **peut exister et être développé avant Auth V1**. La condition chronologique de création du projet après Auth V1 est **ABROGÉE pour ce pilote précis**.
- Les premiers tests réels MIC–Auth se déroulent **après** la qualification technique G6 de Monarque Auth et la disponibilité de ses services.
- Des tests MIC avec identité/issuer fictifs ne comptent ni comme pilote réel G7 ni comme preuve G6.
- L'intégration initiale ne confère aucun droit métier à partir de la seule connexion SSO; elle exige une invitation approuvée et une autorisation MIC explicite.
- **Monarque Connect demeure le premier projet d'étude de compatibilité** ; ni migration ni modification automatique de son code.
- Cet amendement ne change **aucun** choix ARCH-001/002/005, PROTO-101/102/103/105, SEC-101/102, GOV-101/102, OPS-102/103 : Keycloak, NestJS control plane, identité globale, protocoles et gates restent retenus.
- Ce document **ne constitue pas** une autorisation de coder Monarque Auth avant G5, ni un constat de qualification G6, ni une approbation d'exploitation. La priorité actuelle est définie par le document 17.
- Les conditions juridiques de l'usage de données réelles restent distinctes du fait que les composants techniques puissent être déployés.

## Préséance
Cet amendement remplace explicitement :
1. La condition chronologique de `GF-DEC-03` dans `docs/07_NOUVELLES_APPLICATIONS_ET_PILOTE.md`.
2. Les formulations incompatibles de `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`, `README.md` et `docs/09_CRITERES_DE_QUALIFICATION_V1.md`.

Toute autre politique antérieure non contradictoire reste applicable.

## Critères de sortie G7
- G6 qualifié avec preuves indépendantes MIC; IdP/clients/scopes/Audience correctement configurés.
- Code MIC testé : API headless, BFF et flux OIDC complets, aucun login propre.
- Invitations MIC, `(iss,sub)`, MFA OWNER, révocation, inter-app isolation, échecs IdP, sauvegardes et logs vérifiés.
- Rapport de sécurité et décision formelle avant comptes réels ; aucun module financier.
