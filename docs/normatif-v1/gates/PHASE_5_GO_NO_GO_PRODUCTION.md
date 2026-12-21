# Phase 5 — Go/No-Go production

**État : garde-fou de release livré ; décision actuelle `NO-GO` production.**
La Phase 5 formalise la décision de production et empêche une promotion accidentelle
tant que G4 et G6 ne sont pas qualifiés. Elle clôt le travail d'ingénierie du gate,
mais ne transforme pas les preuves manquantes en validation.

## Décision actuelle

Le fichier machine-readable [`release/g5-production-gate.json`](../../../release/g5-production-gate.json)
est la source de vérité de la décision courante :

- `NO-GO` pour production, trafic réel et comptes réels ;
- `GO limité` pour développement/CI sur données synthétiques ;
- OPS-102 mono-hôte accepté comme risque et évolution future, sans veto autonome ;
- aucun déploiement ou changement du VPS n'est déclenché par cette Phase 5.

## Matrice de sortie

| Preuve | État | Conséquence |
|---|---:|---|
| Build, typecheck, tests et provider Keycloak live | PASS CI | nécessaire mais insuffisant |
| G4 opérationnel complet | OUVERT | restauration VPS, RPO/RTO, SMTP, charge et exploitation restent à prouver |
| G6 SIPER humain + M2M | HARNESS LIVRÉ | résultat CI G6 requis avant toute intégration réelle |
| Gestionnaire de secrets et rotation | OUVERT | l'injection JSON reste limitée au développement/CI |
| Matrice des risques résiduels acceptée | EN ATTENTE | pas de décision de lancement |
| Configuration de production revue | EN ATTENTE | pas de hostname/upstream Auth activé |

## Garde-fou exécutable

Depuis `apps/control-plane` :

```text
npm run release:gate:report   # état lisible, toujours non bloquant
npm run release:gate          # échoue tant que le manifest n'est pas GO complet
```

Le workflow manuel [Production Go-No-Go gate](../../../.github/workflows/production-gate.yml)
réexécute la même règle sur GitHub Actions. Il doit rester rouge avec la décision
actuelle : ce résultat est intentionnel et protège la production.

## Conditions pour passer à `GO`

1. Produire les preuves G4 restantes sur hôte isolé et sur le VPS sans impact aux
   workloads existants.
2. Exécuter G6 sur le contrat SIPER-first : OIDC humain, PKCE, client_credentials,
   audience/scopes, grants, révocation, sessions et refus négatifs.
3. Brancher le gestionnaire de secrets approuvé, mesurer une rotation et supprimer la
   dépendance de production à `OAUTH_CLIENT_SECRETS_JSON`.
4. Tester SMTP de bout en bout et fixer la politique DMARC applicable.
5. Faire accepter explicitement la matrice de risques et la décision G5 production par
   le propriétaire, puis modifier le manifest sur un commit traçable.

La modification du manifest vers `GO` est une décision de gouvernance, pas une simple
correction technique. Elle doit intervenir après les preuves, jamais pour faire passer
la CI.
