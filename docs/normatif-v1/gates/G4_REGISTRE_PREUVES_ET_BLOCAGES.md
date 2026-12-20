# G4 — Registre des preuves d'exploitation et points bloquants

**État : BLOQUÉ — inventaire documentaire seulement, aucune qualification d'hébergement.** Dernière revue : 20 décembre 2026. Aucun service n'a été installé, redémarré ou modifié.

## Faits décidés et limites de preuve

| Domaine | Fait ou décision disponible | Preuve encore requise / état |
|---|---|---|
| Hôte | hPanel et SSH confirment `srv1659372`, Debian 13.8, région Paris, KVM 2, 2 vCPU, 8 Go RAM, 100 Go disque et 8 To de bande passante; expiration affichée 10/05/2027. L'adresse hPanel/SSH est `187.77.175.51`; l'ancien alias `monarque-user` vers `89.116.38.87` a expiré et ne correspond pas au VPS affiché. | État observé en lecture seule le 20/12/2026. Accès hPanel via délégation d'administration; facturation complète non consultée. |
| Capacité/charge | hPanel (fenêtre 24 h, points de 30 min) affiche CPU autour de 5,6–6,3 %, RAM autour de 3,12–3,15 Go, disque autour de 83,52–83,53 Go. SSH : 84 Go utilisés, 11 Go disponibles (89 %), 3,1 Go RAM utilisés, 4,6 Go disponibles selon Linux, **aucun swap**. | Pas de mesure de pics de charge concurrente ni de contention JVM/PostgreSQL. La marge disque de 11 Go ne permet pas d'ajouter Auth sans plan de capacité et preuve d'absence d'impact. |
| Services/réseau | Nginx existant écoute sur `0.0.0.0:80` et `:443`; PostgreSQL 17, Redis et workloads Monarque Connect, HappiGuest et autres sites sont actifs. Les bases/services applicatifs observés écoutent principalement en loopback. Aucun conteneur Monarque Auth n'est présent. | Ne pas ajouter de proxy ni de service à l'aveugle; relever précisément les vhosts, limites Docker et consommation par produit avant un déploiement futur. |
| Pare-feu | Pare-feu hPanel sans règle créée; sur Debian, UFW est actif, entrée par défaut refusée, règles entrantes 22/tcp, 80/tcp, 443/tcp et 51820/udp, y compris IPv6. | Pas de revue exhaustive des règles de forwarding Docker ni de test externe de ports. Les ports HTTP/HTTPS sont ouverts globalement pour les sites existants. |
| Architecture et disponibilité | OPS-102 demande au moins deux hôtes Keycloak indépendants, DB avec réplication/failover et entrée sans SPOF. | L'hôte unique ne satisfait pas OPS-102; aucune dérogation n'est approuvée. Aucun SLA/RPO/RTO démontré. |
| Budget/serveurs | Budget additionnel déclaré <100 USD/mois; pas de serveur supplémentaire payé avant mars 2027. hPanel affiche une option de sauvegardes quotidiennes à 6 USD/mois. | Factures, contrat/devis de services Auth et coût total : NON VÉRIFIÉS; l'option quotidienne n'a pas été activée ni achetée. |
| DNS/TLS | Zone `monarquegrp.com` visible, serveurs de noms Hostinger `apollo.dns-parking.com` et `athena.dns-parking.com`; domaine actif avec expiration affichée 07/05/2027 et renouvellement automatique. | Aucune entrée `auth` dans la zone observée; aucun SSL n'est indiqué dans la fiche domaine. Pas de configuration Auth/TLS prête. |
| SMTP | Les enregistrements Hostinger Mail sont présents : MX, SPF `~all`, trois CNAME DKIM, autodiscover/autoconfig; DMARC `p=none`. | Pas de boîte de service Auth, credentials, test TLS/délivrabilité, volume/quotas ni test d'envoi; `p=none` ne constitue pas une politique DMARC d'application. |
| Données et juridiction | Les données RH réelles sont exclues avant autorisations sécurité, confidentialité et conformité. | Pays/résidence, responsables, traitements, transferts, rétention et avis applicables : NON ÉTABLIS. |
| Reprise | hPanel liste deux sauvegardes automatiques hebdomadaires datées des 20/12 et 12/12, stockées aux Pays-Bas; taille 83,52 et 82,22 Go; estimation fournisseur de restauration 2 h 46. G2 a restauré PostgreSQL Keycloak dans un runner jetable, même version. | Les sauvegardes hPanel portent sur le VPS complet et ne prouvent pas une restauration applicative cohérente. L'estimation de 2 h 46 dépasse RTO 60 min; chiffrement, test réel, copie sous contrôle Auth, RPO 15 min et rollback applicatif : NON PROUVÉS. Option quotidienne affichée à 6 USD/mois, non activée. |
| Sécurité/runbooks | Contrats et contrôles sont spécifiés dans le cahier SIPER-first. | Threat model opérationnel, gestion des secrets, MFA admin réel, segmentation, rotation, réponse incident et runbooks : NON ACCEPTÉS sur l'hôte. |
| SLO et charge | Cibles historiques 99,9 %, RPO 15 min, RTO 60 min. | Charge/contension/failover non testés; l'estimation hPanel de 2 h 46 ne respecte pas RTO 60 min. Aucune cible n'est garantie. |

## Risques ouverts requis pour G4

- **G4-R1 / OPS-102** : point de panne unique; aucune ouverture multi-application à comptes réels sans HA conforme ou dérogation interne écrite, spécifique et datée. La contrainte budgétaire ne constitue pas cette dérogation.
- **G4-R2 / OPS-103** : cibles de disponibilité et de reprise non mesurées; aucune promesse de SLA.
- **G4-R3 / PRIV-001** : juridiction, rôles de traitement et obligations applicables non établis; aucune donnée RH réelle.
- **G4-R4 / MAIL-001** : livraison et sécurité du mail transactionnel non testées; les parcours de vérification/récupération ne sont pas prêts à être annoncés.
- **G4-R5 / BACKUP-001** : les sauvegardes complètes hPanel sont hebdomadaires et leur estimation de restauration est 2 h 46; pas de restauration représentative ni de RPO/RTO opérationnel prouvé.
- **G4-R6 / CHANGE-001** : une ancienne clé locale vise une autre IP et expire; la référence à utiliser est l'IP hPanel `187.77.175.51`. Réconcilier proprement les alias SSH et vérifier qui détient l'accès permanent.
- **G4-R7 / CAPACITY-001** : 89 % du disque occupé, 11 Go libres et aucun swap sur un hôte mutualisé. Un runtime Keycloak/JVM, deux bases et leurs sauvegardes peuvent faire tomber les sites déjà hébergés; ne pas déployer avant mesures et arbitrage de capacité.
- **G4-R8 / DNS-001** : aucun record `auth` ni SSL visible dans la zone/domaine; les contrats DNS/TLS/hostname ne sont pas activables en l'état observé.
- **G4-R9 / MAIL-001** : DMARC est à `p=none`; mail Auth et récupération de compte ne sont pas prêts à être annoncés avant test et politique adoptée.

## Conditions de sortie G4

Compléter l'inventaire vhosts, Docker/forwarding, pics et capacité; attester contrats/coûts et politique de sauvegarde; définir DNS/TLS, boîte SMTP et politique SPF/DKIM/DMARC par cible; tester une restauration représentative et mesurer RPO/RTO; documenter juridiction/rétention, secrets, runbooks et incidents; présenter OPS-102 sans le requalifier; faire accepter explicitement la matrice résiduelle. Les preuves actuelles suffisent à interdire un déploiement sur le VPS tel qu'il est, mais pas à fermer G4 ni autoriser des données réelles.

**Aucune action distante de mutation n'a été tentée.** Le résultat G4 reste BLOQUÉ jusqu'aux preuves ci-dessus. Le G5 ne peut donc pas être prononcé sur cette base.
