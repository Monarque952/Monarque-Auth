# Phase 7 — pilote réel G7 SIPER

**État : BLOQUÉ — préflight documenté, pilote réel non exécuté.**

G7 est le premier parcours SIPER réel après la qualification technique G6. Il
doit rester limité à des comptes, organisations et données synthétiques jusqu'à
la décision de lancement correspondante. Cette phase ne donne aucun droit métier
à un utilisateur simplement authentifié et ne remplace ni G4 ni le Go/No-Go de
production.

## Baselines vérifiées

| Élément | Valeur | Preuve / limite |
|---|---|---|
| Monarque Auth G6 | merge `583d7a170c0a9237f08574e44f2b44e592ef5050` | G6 post-merge `50840130303` PASS |
| SIPER candidat | `main` / `a5d793cfd3f4f9b0b45216f338948674cfa7c9eb` | SIPER CI `50838424679` et Security `50838424462` PASS |
| SIPER checkout local | branche `monarque/workflow-notifications` / `af2a4f4` | non canonique pour G7, non utilisé |
| Contrat de token | `siper-api` + `siper:access` humain ; `siper-api` + `siper:service` M2M | issuer et subject exacts ; claims RH interdits côté Auth |

## Préflight réseau en lecture seule

Le 21/12/2026, `auth.monarquegrp.com` résout bien vers `187.77.175.51`, mais
`https://auth.monarquegrp.com/.well-known/openid-configuration` et le health
endpoint Auth répondent `503` avec `{"status":"not_deployed"}`. Le domaine et
TLS sont donc observables, mais aucun runtime Auth exploitable pour G7 n'est
déployé derrière l'upstream.

## Préconditions bloquantes

1. Autorisation écrite distincte du détenteur des droits SIPER couvrant le test,
   l'intégration et le déploiement éventuel. La visibilité GitHub ou une
   autorisation générique ne la remplace pas.
2. Décision du commit SIPER canonique et environnement de pilote isolé ; aucun
   test G7 ne doit utiliser le checkout local sur une branche de fonctionnalité.
3. Issuer Monarque Auth HTTPS réellement accessible, discovery/JWKS publiables,
   clients humains et service enregistrés par environnement, secrets hors dépôt.
4. Instance SIPER de pilote HTTPS avec PostgreSQL séparée, fixtures synthétiques
   et workflow approuvé de bootstrap organisation/membership ; aucun accès direct
   à la base Auth.
5. Acceptation écrite des risques, de la conservation, de la juridiction, des
   journaux et de la fenêtre d'accès résiduel avant toute donnée réelle.

## Matrice de preuves G7

| ID | Preuve requise | Critère d'acceptation | État |
|---|---|---|---|
| G7-01 | Discovery et JWKS | HTTPS, issuer exact, clé RS256 vérifiable par SIPER | BLOQUÉ — runtime absent |
| G7-02 | Humain Authorization Code + PKCE | token access avec `iss`, `sub`, `aud=siper-api`, `typ=Bearer`, `azp` approuvé et `siper:access` | BLOQUÉ — runtime absent |
| G7-03 | Backend `client_credentials` | client confidentiel dédié, `siper:service`, `aud=siper-api`, aucun claim humain/RH | BLOQUÉ — runtime absent |
| G7-04 | Rejets négatifs | mauvais client, issuer, audience, scope, redirect, PKCE et ID token refusés | BLOQUÉ — runtime absent |
| G7-05 | Rotation JWKS | ancien token vérifiable selon la politique, nouvelle clé observée, aucune clé privée exposée | BLOQUÉ — runtime absent |
| G7-06 | Révocation et suspension | grant SIPER, identité Auth, expiration et membership local testés avec fenêtre résiduelle observée | BLOQUÉ — runtime absent |
| G7-07 | Bootstrap SIPER | organisation et premier membership créés par le workflow de confiance, sans secret dans Git | BLOQUÉ — autorisation/runtime requis |
| G7-08 | Parcours E2E jetable | navigateur humain puis API SIPER, résolution `(issuer, subject)`, organisation/établissement/permission et refus cross-tenant | BLOQUÉ — autorisation/runtime requis |

## Procédure de sortie

Le pilote ne pourra passer `PASS` qu'après production de journaux masqués,
versions, SHA, URLs d'environnement, fixtures, résultats positifs et négatifs,
mesure de la fenêtre de révocation, preuve de restauration et rapport de sécurité.
Le propriétaire devra ensuite accepter la matrice de risques et consigner un
Go/No-Go séparé. L'absence d'OPS-102 reste un risque mono-hôte accepté, mais ne
supprime aucune des autres conditions.

## Décision actuelle

G6 est PASS techniquement en synthétique ; G7 est **NON EXÉCUTÉ**. Aucun compte
réel, aucune donnée RH, aucun trafic SIPER de production et aucun déploiement ne
sont autorisés par ce document. La prochaine action admissible est de fournir
l'autorisation écrite SIPER et les paramètres d'un environnement de pilote
isolé ; ensuite seulement le préflight pourra être exécuté.
