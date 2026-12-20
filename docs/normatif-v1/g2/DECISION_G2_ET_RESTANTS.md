# Décision de gate G2 — 20 décembre 2026

**État : G2 QUALIFIÉ pour la compatibilité technique SIPER-first de Keycloak 26.8.3 dans CI isolée.** L'autorisation et la preuve POC ne valent pas G5, G6, production ni autorisation d'utiliser SIPER.

## Résultats reproductibles

Les runs [Keycloak G2 POC #50599822458](https://github.com/jupi-z/Monarque-Auth/actions/runs/50599822458) et [Specification CI #50599822464](https://github.com/jupi-z/Monarque-Auth/actions/runs/50599822464) ont réussi sur `b239f797b6e4c34077d724b97c354eb0d892c9bc`. Le candidat est Keycloak 26.8.3, publiée le 15/12/2026; sa correction/maintenance doit être revérifiée au moment de G5 avant de figer une livraison.

Les scénarios KC-01 à KC-12 sont détaillés dans [le plan G2](PLAN_QUALIFICATION_KEYCLOAK.md). Ils couvrent l'OIDC humain synthétique, PKCE, `state`/`nonce`, pairwise, client_credentials SIPER, grants, rotation de secret/JWKS, logout, passkey CTAP2 virtuelle, suspension et restauration PostgreSQL même-version.

## Conditions encore ouvertes

| Point | État | Traitement requis |
|---|---|---|
| Mise à niveau et retour arrière après migration du schéma | PASS | KC-15 a migré 26.8.2-3 → 26.8.3, validé realm/clients/compte/passkey, restauré la sauvegarde pré-migration puis relancé 26.8.2; l'ancienne version n'a jamais ouvert le schéma migré. Restauration complète même-version réussie. |
| Correspondance durable `(issuer, subject)` → UUID Monarque | SPÉCIFIÉE, NON IMPLÉMENTÉE | Le contrat SQL candidat impose l'unicité; l'essai G6 devra tester création, collision, révocation et reprise dans le control plane. Aucun code applicatif n'est ajouté avant G5. |
| Appareils physiques | NON TESTÉ | Le parcours SIPER initial ne revendique pas le support passkey physique; qualifier Android/Windows Linux avant toute revendication correspondante. iOS reste hors support vérifié. |
| ACR step-up LoA 2 avec passkey | NON QUALIFIÉ | Le flow et son binding sont créés, mais le run expérimental #50651766097 n'a pas obtenu de callback OIDC après l'assertion WebAuthn. Aucune route critique ne doit s'appuyer sur ce résultat; reprendre une qualification end-to-end dédiée avant usage. |
| Profil d'accès JWT RFC 9068 | ÉCART OBSERVÉ, ARBITRAGE REQUIS | Keycloak émet l'en-tête protégé `typ=JWT` et le claim payload `typ=Bearer`; SIPER valide actuellement le second. RFC 9068 exige `at+jwt` ou `application/at+jwt` dans l'en-tête protégé. Ne pas annoncer la conformité RFC 9068; arbitrer l'alignement Auth/SIPER avant G6. |
| Fédération, HA, production et VPS partagé | HORS PÉRIMÈTRE G2 | Reporter à une décision de portée/aux gates concernés; aucune affirmation de conformité ou de disponibilité. |

Les limites de mapping et d'appareils sont compatibles avec le périmètre SIPER-first lorsqu'elles restent des conditions G6 et qu'aucun support n'est annoncé. L'upgrade/rollback est une exigence explicite du critère G2 et demeure bloquante pour la clôture G2.

## Décision

**Décision G2 :** critères techniques Keycloak SIPER-first satisfaits dans le périmètre expérimental. Les tests physiques, la persistance du mapping dans le futur control plane et l'exploitation de production restent aux gates de réalisation/G6/G4; aucun appareil ou service de production n'est déclaré supporté par G2. G5 est distinct et reste bloqué par G4.

## Références

- [Critères de qualification, section G2](../../09_CRITERES_DE_QUALIFICATION_V1.md)
- [Keycloak 26.8.3 upgrading guide](https://www.keycloak.org/docs/26.8.3/upgrading/)
- [Plan de qualification G2](PLAN_QUALIFICATION_KEYCLOAK.md)
