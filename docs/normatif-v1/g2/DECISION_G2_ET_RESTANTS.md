# Décision de gate G2 — 20 décembre 2026

**État : EN COURS — G2 non qualifié.** L'autorisation d'exécuter le POC synthétique ne vaut pas acceptation des critères restants.

## Résultats reproductibles

Le run [Keycloak G2 POC #50597634654](https://github.com/jupi-z/Monarque-Auth/actions/runs/50597634654) et le run [Specification CI #50597634625](https://github.com/jupi-z/Monarque-Auth/actions/runs/50597634625) ont réussi sur `355f57f739e1d600c17f0af15cd2513ca6fdaa1a`. Le HEAD actuel de la PR #10 ne contient depuis ce commit que la consignation de la restauration même-version; aucune modification exécutable n'est ajoutée après ce run. L'image candidate enregistrée est Keycloak 26.8.3, publiée le 15/12/2026. La version doit être revalidée au moment de figer le candidat.

Les scénarios KC-01 à KC-12 sont détaillés dans [le plan G2](PLAN_QUALIFICATION_KEYCLOAK.md). Ils couvrent l'OIDC humain synthétique, PKCE, `state`/`nonce`, pairwise, client_credentials SIPER, grants, rotation de secret/JWKS, logout, passkey CTAP2 virtuelle, suspension et restauration PostgreSQL même-version.

## Conditions encore ouvertes

| Point | État | Traitement requis |
|---|---|---|
| Mise à niveau et retour arrière après migration du schéma | EN COURS | L'essai KC-15 est ajouté au workflow : patch 26.8.2-3 → 26.8.3, puis restauration de la base pré-migration avant de relancer 26.8.2. Ne jamais ouvrir l'ancien moteur sur le schéma migré. Le premier run a exposé une assertion de version mal paramétrée (attente 26.8.3 pendant l'exercice du baseline 26.8.2); l'attente est corrigée, la clôture attend un run CI vert sur le HEAD de la PR. |
| Correspondance durable `(issuer, subject)` → UUID Monarque | SPÉCIFIÉE, NON IMPLÉMENTÉE | Le contrat SQL candidat impose l'unicité; l'essai G6 devra tester création, collision, révocation et reprise dans le control plane. Aucun code applicatif n'est ajouté avant G5. |
| Appareils physiques | NON TESTÉ | Le parcours SIPER initial ne revendique pas le support passkey physique; qualifier Android/Windows Linux avant toute revendication correspondante. iOS reste hors support vérifié. |
| Fédération, HA, production et VPS partagé | HORS PÉRIMÈTRE G2 | Reporter à une décision de portée/aux gates concernés; aucune affirmation de conformité ou de disponibilité. |

Les limites de mapping et d'appareils sont compatibles avec le périmètre SIPER-first lorsqu'elles restent des conditions G6 et qu'aucun support n'est annoncé. L'upgrade/rollback est une exigence explicite du critère G2 et demeure bloquante pour la clôture G2.

## Décision

G2 reste ouvert jusqu'à preuve de l'essai upgrade/rollback (ou amendement explicite des critères par le propriétaire). Aucun résultat de cette note ne vaut G5, autorisation de livraison applicative, qualification de production ou autorisation d'utiliser SIPER sous sa licence.

## Références

- [Critères de qualification, section G2](../../09_CRITERES_DE_QUALIFICATION_V1.md)
- [Keycloak 26.8.3 upgrading guide](https://www.keycloak.org/docs/26.8.3/upgrading/)
- [Plan de qualification G2](PLAN_QUALIFICATION_KEYCLOAK.md)
