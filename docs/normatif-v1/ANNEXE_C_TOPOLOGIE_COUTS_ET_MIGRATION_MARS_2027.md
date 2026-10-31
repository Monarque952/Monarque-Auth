# Annexe C — Topologie KVM2 partagée, exploitation transitoire et migration après mars 2027

**Statut : plan technique à vérifier, sans accès SSH/hPanel, devis ou mesures.** La date de mars et la cible budgétaire proviennent de la direction, pas de contrats fournisseur.

## Situation déclarée (31 octobre 2026)
- Hôte Hostinger KVM2 sous Debian, accès SSH/hPanel intégral, héberge déjà sites MonarQue Group et HappiGuest.
- Monarque Auth **ne dispose d'aucun serveur additionnel payé** avant mars 2027.
- Un ou deux serveurs additionnels sont envisagés à partir de mars 2027, pas commandés.
- Budget additionnel visé **strictement inférieur à 100 USD/mois**, hors coût déjà engagé du VPS; le coût réel des backups/services peut dépasser cet objectif.
- Domaine d'authentification `auth.monarquegrp.com` et SMTP Hostinger Mail.
- Nombre de comptes/connexion simultanée inconnu et date visée 31/01/2027.

## Phase 0 — Audit NON destructif obligatoire
1. Identifier version Debian, architecture et ressources CPU/RAM/disque *libres*; constater charge réelle de HappiGuest/sites et pics.
2. Inventorier reverse proxy déjà présent, ports 80/443, réseau conteneurs, DNS, certificats, services systemd, DB, sauvegardes et ressources swap.
3. Vérifier politiques de patching, pare-feu, segmentation ports admin, accès root/SSH et supervision.
4. Contrôler Hostinger Mail (compte dédié, quotas, TLS, SPF/DKIM/DMARC, liens confirmation et délivrabilité).
5. **Aucune commande d'installation/modification** avant validation de l'inventaire et backup existant vérifié. Ne pas perturbuer HappiGuest.

## Phase 1 — Topologie transitoire, mono-hôte
```text
Internet
   |
HTTPS / reverse proxy EXISTANT (à identifier)
   |-- auth.monarquegrp.com → Keycloak (mode production)
   |                         OIDC public, admin REST NON public
   |-- control plane API administration → réseau VPN/privé, pas public
   |-- console Next.js facultative → réseau VPN/privé, cliente API
   |-- autres sites/HappiGuest existants : inchangés
Réseau privé local :
   Keycloak ↔ DB_keycloak / role_keycloak
   NestJS API ↔ DB_monarque_control / role_control
   Worker outbox → Keycloak Admin REST / SMTP Hostinger
Volumes séparés, secrets externes, snapshots + backups off-host contrôlés
```
- Sans node-hôtes indépendants, il s'agit d'une **installation non HA**, même si chaque service fonctionne correctement.
- Limites CPU/mémoire/disque par service, notamment JVM Keycloak et Postgres, avec tests de contention.
- Mode Keycloak `start` + hostname/TLS corrects, **jamais `start-dev` exposé**.
- Pas d'exposition console admin/keycloak REST au public, pas de 2e proxy concurrent sur 80/443.

## Phase 2 — Après acquisition des serveurs (au plus tôt mars 2027)
- Étudier scénario A : 1 serveur supplémentaire et sauvegarde distante (améliore isolation, mais **ne satisfait pas nécessairement** OPS-102/DB failover).
- Étudier scénario B : 2 serveurs supplémentaires, séparation de Keycloak, quorum/répartition et base PostgreSQL HA; un LB non monopoint et monitoring doivent être démontrés. Le simple nombre d'hôtes ne suffit pas.
- Le choix final dépend de ressources et prix réels, bande passante inter-hôtes, réseau privé, stockage, latence et tests failover; pas de coûts ou de garanties inventés.
- Migrer en conservant le public `issuer` et les clients/redirects, exporter les secrets correctement, configurer replication/failover, tester restauration, rotation, upgrade, bascule et rollback.
- Observer la période de coexistence et la déconnexion lors du changement; ne pas prétendre à zéro interruption avant tests.

## Arbitrage OPS-102 / OPS-103
| Élément | Mono-KVM2 | Production HA adoptée |
|---|---|---|
| Keycloak | Un hôte, SPOF | >=2 hôtes indépendants |
| DB | Deux DB logiques sur un disque/hôte | DB avec réplication + failover prouvé |
| HTTPS entrée | Proxy existant, SPOF | LB sans SPOF prouvé |
| RPO 15 min / RTO 60 min | Objectifs **non démontrés** | Mesurer, pas supposer |
| 99,9 % | **Pas de SLA annoncé** | Mesurer disponibilité réelle |

- Une release technique peut être construite et déployée sur mono-hôte.
- La qualification du **déploiement multi-app avec vrais comptes** ne doit pas affirmer OPS-102 satisfait. Une exception interne requiert approbation spécifique, registre de risques, plan de migration et période de validité.
- Les éventuelles obligations externes relatives à l'hébergement de données réelles ne sont pas supprimées par la responsabilité du propriétaire.

## Check-list de preuve
`AUDIT_DNS`, `AUDIT_TLS`, `AUDIT_CPU_RAM_DISK`, `TEST_ISOLATION`, `TEST_SMTP`, `TEST_DB_RESTORE`, `TEST_KEYCLOAK_RESTORE`, `TEST_OUTBOX_REPLAY`, `TEST_NO_GUI_API`, `TEST_FAILOVER_FUTUR`. Chaque élément est **TODO**, et aucun n'est considéré acquis.

Source technique Keycloak : https://www.keycloak.org/server/configuration-production
