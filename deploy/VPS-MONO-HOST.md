# Monarque Auth — déploiement mono-hôte (G7 pilote)

Ce paquet déploie uniquement le control plane Auth et Keycloak sur un réseau
Docker privé, avec deux bases PostgreSQL dédiées. Les ports sont publiés sur
loopback (`8180` pour Keycloak et `3100` pour l'API) afin de ne pas toucher aux
services déjà présents sur le VPS. Nginx reste le seul point d'entrée public.

Le déploiement est une preuve de pilote synthétique G7. Il ne constitue pas un
Go production : G4 (restauration/exploitation), l'acceptation de risque complète
et la qualification SIPER réelle restent à produire. OPS-102 est explicitement
acceptée comme risque mono-hôte et demeure une évolution HA recommandée.

## Préparation

Créer `/etc/monarque-auth/auth.env` hors dépôt, propriétaire `root:root`, mode
`600`, avec des secrets générés aléatoirement :

```dotenv
AUTH_DB_NAME=monarque_auth
AUTH_DB_USER=monarque_auth
AUTH_DB_PASSWORD=<secret aléatoire>
KEYCLOAK_DB_USER=keycloak
KEYCLOAK_DB_PASSWORD=<secret aléatoire>
KEYCLOAK_ADMIN_USERNAME=kc-bootstrap
KEYCLOAK_ADMIN_PASSWORD=<secret aléatoire>
KEYCLOAK_ISSUER=https://auth.monarquegrp.com/realms/monarque-siper-g7
KEYCLOAK_ADMIN_CLIENT_ID=kc-admin-api
KEYCLOAK_ADMIN_CLIENT_SECRET=<secret aléatoire>
AUTH_CONTROL_AUDIENCE=auth-control-plane
```

Le client `kc-admin-api` et le realm `monarque-siper-g7` sont créés par le
bootstrap G7 contrôlé après le premier démarrage. Aucun secret ne doit être
commité ou copié dans GitHub.

## Exécution contrôlée

Depuis une copie exacte de la branche `main` qualifiée :

```sh
docker compose --env-file /etc/monarque-auth/auth.env \
  -f deploy/compose.auth.yaml up -d --build auth-db keycloak-db keycloak
docker compose --env-file /etc/monarque-auth/auth.env \
  -f deploy/compose.auth.yaml run --rm auth-migrate
docker compose --env-file /etc/monarque-auth/auth.env \
  -f deploy/compose.auth.yaml up -d control-plane
curl --fail http://127.0.0.1:3100/control/api/v1/health/live
curl --fail http://127.0.0.1:3100/control/api/v1/health/ready
```

Le basculement Nginx vers les upstreams ne doit intervenir qu'après ces deux
réponses et la vérification OIDC/JWKS. Toujours exécuter `nginx -t` puis
`systemctl reload nginx`; ne jamais redémarrer Nginx à l'aveugle.
