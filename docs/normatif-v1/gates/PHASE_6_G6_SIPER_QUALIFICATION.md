# Phase 6 — qualification G6 SIPER-first

**État : harness de qualification livré ; résultat à produire par la CI isolée.**
Cette phase qualifie Monarque Auth avec Keycloak éphémère, PostgreSQL jetable, un
parcours OIDC humain synthétique et un client M2M synthétique. Elle ne connecte pas
SIPER réel, ne déploie pas le VPS et n'utilise aucune donnée RH réelle.

## Couverture du harness

| ID | Scénario | Preuve attendue |
|---|---|---|
| G6-AUTH-01 | Authorization Code + PKCE S256 | état, signature RS256, issuer, subject, audience SIPER, scopes |
| G6-AUTH-02 | Full API headless | token humain validé sur `/identities` sans frontend |
| G6-AUTH-03 | Step-up | opération critique refusée sans `acr=siper-phishing-resistant` récent |
| G6-AUTH-04 | Refus de scope | token sans `auth:control:read` refusé par l'API |
| G6-M2M-01 | `client_credentials` SIPER | audience `siper-api`, `siper:service`, aucun claim humain/RH |
| G6-GRANT-01 | Révocation de grant | nouveaux tokens sans `siper:access` ni audience SIPER |
| G6-GRANT-02 | Suspension globale | identité suspendue refusée par le control plane |

Le workflow [G6 SIPER qualification](../../../.github/workflows/keycloak-g6-qualification.yml)
crée le realm et les clients à usage unique, démarre le control plane, exécute le
parcours Chromium et détruit tout l'environnement à la fin. Les secrets et tokens sont
éphémères, masqués et absents des artifacts.

## Frontières vérifiées

- Monarque Auth émet l'identité globale et vérifie issuer, signature, audience,
  expiration, `typ=Bearer` et scopes.
- SIPER reçoit uniquement le contrat `siper-api`/`siper:access` pour un humain autorisé
  et `siper-api`/`siper:service` pour le backend M2M.
- Les organisations, établissements, appartenances et permissions RH ne sont jamais
  ajoutés aux claims Auth; ils restent à SIPER.
- Le control plane refuse les scopes absents, le step-up absent et les identités
  suspendues.

## Limites

G6 reste une qualification technique synthétique. Elle ne prouve pas la délivrabilité
SMTP, la conformité, la capacité du VPS, la HA OPS-102, les appareils physiques, ni le
pilote SIPER réel G7. Après un run G6 vert, une autorisation distincte et la décision
G5 production restent nécessaires avant toute donnée RH ou trafic réel.
