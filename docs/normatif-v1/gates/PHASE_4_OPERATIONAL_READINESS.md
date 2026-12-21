# Phase 4 — sécurité, reprise et compatibilité

**État : IMPLÉMENTATION ET QUALIFICATION CI TERMINÉES ; G4 d'exploitation reste partiel.**
Cette phase transforme les exigences de sécurité/reprise en contrôles exécutables sans
déployer Auth ni exposer de données réelles. Elle ne constitue pas une autorisation de
production, ne satisfait pas OPS-102 et ne remplace pas G6.

## Livrables

| Domaine | Contrôle | Preuve | État |
|---|---|---|---|
| Dépendances | Audit npm sans vulnérabilité haute/critique | Étape `Audit dependencies and generate SBOM` de la CI | PASS CI |
| Inventaire logiciel | SBOM CycloneDX généré depuis le lockfile | `sbom.cdx.json` validé dans la CI (artifact non conservé) | PASS CI |
| Schéma | Migration idempotente et checksum protégée | Deux exécutions de `npm run db:migrate` | PASS CI |
| Sauvegarde | Dump PostgreSQL custom, sans propriétaire ni privilèges | Étape `Exercise isolated database backup and restore` | PASS CI synthétique |
| Restauration | Base restaurée dans une base jetable isolée; marqueur et migration retrouvés | Même étape CI, aucune donnée permanente | PASS CI synthétique |
| Compatibilité | Build/typecheck, tests HTTP, outbox et provider Keycloak live | Auth control plane CI | PASS CI |
| Exploitation hôte | Inventaire lecture seule du VPS, réseau, Docker, Nginx, disque/mémoire | Relevé du 21/12/2026, sans modification distante | OBSERVÉ |

## Runbook de reprise mono-hôte

1. Déclarer l'incident, geler les déploiements et conserver les journaux Nginx,
   control plane, Keycloak et PostgreSQL.
2. Vérifier que l'incident ne concerne pas un autre workload du VPS partagé; ne pas
   redémarrer à l'aveugle et ne pas supprimer de volume.
3. Isoler le composant concerné et prendre un snapshot/sauvegarde avant toute
   réparation.
4. Restaurer PostgreSQL Auth et Keycloak dans un environnement isolé; vérifier le
   checksum de migration, l'issuer public, les identifiants `(issuer, subject)`, les
   clients, les clés et l'état de l'outbox.
5. Vérifier les JWKS, l'audience SIPER, les révocations et l'absence de secret dans les
   journaux. Rejouer uniquement les événements outbox idempotents nécessaires.
6. Effectuer un smoke HTTP protégé et un contrôle SMTP séparé; aucune réouverture ne se
   fait sur la seule base de `/health/live`.
7. Consigner la décision de réouverture, l'écart RPO/RTO et les actions de suivi. Tant
   que le second hôte n'est pas qualifié, ne jamais annoncer HA ou SLA 99,9 %.

## Compatibilité et rollback

- La migration `001_control_plane_baseline` est appliquée dans une transaction et
  protégée par checksum. Le rollback de référence est la restauration d'une sauvegarde
  cohérente dans une base isolée, jamais le démarrage d'une ancienne version sur un
  schéma déjà migré.
- Les effets Keycloak sont idempotents et réconciliés par outbox; une panne fournisseur
  refuse les opérations sensibles au lieu de dégrader l'authentification.
- Les secrets OAuth restent hors base et hors SBOM; toute rotation de production doit
  passer par le gestionnaire de secrets approuvé et être mesurée.

## Limites G4 restantes

La CI prouve une restauration PostgreSQL synthétique, pas la restauration du VPS
Hostinger ni le RPO/RTO réel. Il reste à prouver avant un Go production :

- une sauvegarde/restauration applicative contrôlée de Keycloak **et** du control plane
  sur hôte isolé;
- la charge et l'impact sur HappiGuest/Monarque Connect, ainsi que l'absence de swap et
  la marge disque du VPS partagé;
- un test SMTP de bout en bout avec `no-reply@monarquegrp.com`, sans secret dans Git,
  et une décision DMARC;
- la juridiction, la rétention, le modèle de menace opérationnel, le MFA admin réel et
  les runbooks d'incident acceptés;
- une matrice résiduelle et un Go/No-Go G5 production distincts. OPS-102 reste une
  évolution HA recommandée et un risque accepté, jamais une condition absolue.
