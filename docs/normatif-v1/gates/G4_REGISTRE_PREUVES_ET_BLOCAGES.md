# G4 — Registre des preuves d'exploitation et points bloquants

**État : BLOQUÉ — inventaire documentaire seulement, aucune qualification d'hébergement.** Dernière revue : 20 décembre 2026. Aucun service n'a été installé, redémarré ou modifié.

## Faits décidés et limites de preuve

| Domaine | Fait ou décision disponible | Preuve encore requise / état |
|---|---|---|
| Hôte | La décision 14 et l'annexe C déclarent un Hostinger Debian KVM2 partagé avec HappiGuest et les sites du groupe. | Un essai SSH en mode non interactif vers l'alias configuré `monarque-user` (89.116.38.87) a expiré après 8 s. OS courant, ressources, ports et services : NON OBSERVÉS. |
| Architecture et disponibilité | OPS-102 demande au moins deux hôtes Keycloak indépendants, DB avec réplication/failover et entrée sans SPOF. | L'hôte unique déclaré ne satisfait pas OPS-102; aucune dérogation n'est approuvée. Aucun SLA/RPO/RTO démontré. |
| Budget/serveurs | Budget additionnel déclaré <100 USD/mois; pas de serveur supplémentaire payé avant mars 2027. | Factures/devis, coût de sauvegarde, capacité et fournisseur : NON VÉRIFIÉS. |
| DNS/TLS | Domaine prévu `auth.monarquegrp.com`. | Détention, enregistrements, proxy, certificats et accès admin : NON VÉRIFIÉS. |
| SMTP | Hostinger Mail est le fournisseur prévu. | Compte/quotas, TLS, SPF/DKIM/DMARC, délivrabilité et liens de vérification : NON TESTÉS. |
| Données et juridiction | Les données RH réelles sont exclues avant autorisations sécurité, confidentialité et conformité. | Pays/résidence, responsables, traitements, transferts, rétention et avis applicables : NON ÉTABLIS. |
| Reprise | G2 a restauré PostgreSQL Keycloak dans un runner jetable, même version. | Sauvegarde off-host chiffrée, séparation des bases, restauration représentative, RPO/RTO et rollback : NON PROUVÉS. |
| Sécurité/runbooks | Contrats et contrôles sont spécifiés dans le cahier SIPER-first. | Threat model opérationnel, gestion des secrets, MFA admin réel, segmentation, rotation, réponse incident et runbooks : NON ACCEPTÉS sur l'hôte. |
| SLO et charge | Cibles historiques 99,9 %, RPO 15 min, RTO 60 min. | Charge/capacité/contension et mesures représentatives : NON TESTÉES; ces cibles ne sont pas garanties. |

## Risques ouverts requis pour G4

- **G4-R1 / OPS-102** : point de panne unique; aucune ouverture multi-application à comptes réels sans HA conforme ou dérogation interne écrite, spécifique et datée. La contrainte budgétaire ne constitue pas cette dérogation.
- **G4-R2 / OPS-103** : cibles de disponibilité et de reprise non mesurées; aucune promesse de SLA.
- **G4-R3 / PRIV-001** : juridiction, rôles de traitement et obligations applicables non établis; aucune donnée RH réelle.
- **G4-R4 / MAIL-001** : livraison et sécurité du mail transactionnel non testées; les parcours de vérification/récupération ne sont pas prêts à être annoncés.
- **G4-R5 / BACKUP-001** : seule une restauration CI même-version est prouvée; absence de preuve d'une copie hors hôte et de restauration opérationnelle.
- **G4-R6 / CHANGE-001** : accès SSH fourni/configuré localement ne garantit pas l'accès; inventaire interrompu par timeout et aucun hPanel/DNS/SMTP observé.

## Conditions de sortie G4

Obtenir l'accès autorisé en lecture seule ou une exportation vérifiable de l'inventaire; relever OS/ressources/services/proxy/ports/DB et charge existante; attester coûts et région; contrôler DNS/TLS/SMTP sans exposer de secrets; définir accès admin, secrets et segmentation; inventorier et restaurer des sauvegardes; documenter juridiction, rétention, runbooks et cibles mesurables; présenter l'écart OPS-102 sans le requalifier; faire accepter explicitement la matrice résiduelle par le propriétaire.

**Aucune action distante de mutation n'a été tentée.** Le résultat G4 est BLOQUÉ jusqu'à obtention des preuves ci-dessus. Le G5 ne peut donc pas être prononcé sur cette base.
