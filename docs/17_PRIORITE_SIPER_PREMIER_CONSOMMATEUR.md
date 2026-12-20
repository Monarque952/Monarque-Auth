# 17 — Priorité SIPER comme premier consommateur de Monarque Auth

Date : 18 décembre 2026
Autorité : décision explicite du propriétaire de Monarque Group
Statut : VALIDÉE comme priorité de réalisation ; elle ne constitue pas une qualification G6 ni une autorisation de production.

## Décision

Monarque Auth sera d'abord développé et utilisé avec SIPER, le service de gestion du personnel. SIPER devient le premier consommateur applicatif réel de Monarque Auth.

Cette décision remplace la priorité pratique précédemment donnée à MonarQue Investment Circle comme premier consommateur. Investment Circle et les autres produits seront intégrés après la qualification de la V1 Auth et après la validation du contrat SIPER–Auth.

Le recentrage de la première livraison Auth aux besoins SIPER est précisé dans [`docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md`](18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md). Les deux décisions doivent se lire ensemble : SIPER est premier consommateur et la portée initiale Auth est SIPER-first ; G0–G5 restent requis.

## Pourquoi SIPER

- SIPER est un service autonome et son périmètre d'identité est limité.
- Il permet de tester les comptes globaux, les sessions, les scopes, l'administration et l'intégration machine-à-machine sur un domaine maîtrisé.
- Il évite de coupler SIPER à Monarque Connect.
- Il permet de valider le contrat d'intégration avant l'extension à l'ensemble de l'écosystème.

## Frontières

Monarque Auth possède :

- les comptes globaux ;
- les credentials, facteurs et sessions ;
- les clients OAuth/OIDC ;
- les sujets et liaisons d'identité ;
- les politiques d'accès globales ;
- l'audit d'identité et de gouvernance.

SIPER possède :

- les employés ;
- les contrats ;
- les présences et absences ;
- les congés ;
- les ayants droit ;
- les rôles et permissions propres à son domaine RH.

Monarque Auth ne devient pas une base RH et SIPER ne crée pas de mots de passe locaux concurrents.

## Parcours initial

1. Monarque Auth est qualifié selon les gates G0 à G6.
2. SIPER intègre OIDC/OAuth selon le contrat approuvé.
3. Les comptes de test sont synthétiques.
4. Les organisations, établissements et permissions RH restent gérés par SIPER pour ce premier périmètre.
5. Les tests de révocation, scopes, cross-organization, replay, panne IAM et restauration sont exécutés.
6. Après preuve de conformité, l'intégration peut être étendue à Monarque Connect, Investment Circle et aux autres produits.

## Limites

Cette décision ne :

- ne déclare pas Monarque Auth implémenté ;
- ne déclare pas Keycloak déployé ou qualifié ;
- ne supprime pas les gates G0 à G6 ;
- ne modifie pas les dépôts SIPER ou Monarque Connect automatiquement ;
- n'autorise pas de données personnelles réelles avant validation sécurité, exploitation et conformité.

Elle fixe uniquement l'ordre de priorité des consommateurs.
