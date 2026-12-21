# Décision propriétaire — déploiement mono-hôte et OPS-102

**Date :** 21 décembre 2026  
**Autorité :** décision explicite du propriétaire dans la conversation de suivi Auth  
**Statut :** DÉCIDÉE — dérogation de disponibilité acceptée pour le périmètre actuel

## Décision

Le propriétaire autorise le déploiement de Monarque Auth sur l'unique VPS actuellement disponible, y compris pour un usage de production, lorsque les autres critères de sécurité, d'exploitation, de qualification et de conformité sont satisfaits.

OPS-102 reste techniquement non satisfaite par cette topologie, mais **elle ne constitue plus une condition absolue de Go/No-Go et ne doit plus bloquer la production à elle seule**.

OPS-102 devient une évolution future fortement recommandée : ajout d'un second hôte, suppression du point de panne unique, réplication/failover PostgreSQL, entrée redondante et mesure des objectifs de disponibilité.

## Limites de la décision

Cette décision :

- accepte explicitement le risque de point de panne unique ;
- n'affirme pas que le mono-hôte est hautement disponible ;
- n'autorise aucun SLA implicite ;
- ne remplace pas G6 ;
- ne remplace pas les tests de sauvegarde/restauration ;
- ne remplace pas les contrôles de secrets, SMTP, capacité, monitoring et runbooks ;
- ne constitue pas à elle seule une autorisation de données RH réelles ;
- ne transforme pas une preuve documentaire en preuve d'exploitation.

Le Go/No-Go production devra donc statuer séparément sur les risques résiduels hors OPS-102. Un refus de production ne pourra plus être motivé par OPS-102 seule, mais pourra toujours l'être par une sauvegarde non restaurable, une sécurité non qualifiée, une capacité insuffisante, une conformité non établie ou l'absence de G6.

## Conditions mono-hôte obligatoires

Avant activation réelle sur le VPS, il faut au minimum :

1. image et configuration de production reproductibles ;
2. secrets injectés hors Git et rotation documentée ;
3. Keycloak en mode production, TLS et hostname corrects ;
4. control plane et deux bases isolés des autres workloads ;
5. limites CPU/RAM/disque et mesure de non-dégradation des sites existants ;
6. sauvegarde applicative Auth et restauration testée ;
7. surveillance, alertes et procédure d'arrêt/rollback ;
8. SMTP vérifié et politique SPF/DKIM/DMARC décidée ;
9. G6 passée sur le périmètre SIPER-first ;
10. décision production distincte et matrice de risques signée.

## Évolution recommandée

Le second hôte prévu en mars 2027 reste une amélioration prioritaire, mais son absence ne bloque pas le logiciel ni le lancement mono-hôte explicitement accepté. Son ajout devra faire l'objet d'une qualification de migration, de réplication, de failover, de sessions et de restauration sans interruption non maîtrisée.
