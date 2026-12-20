# 15 — ADR de cadrage V1 : Full API et mono-hôte transitoire

**Statut global :** API-001 **ADOPTÉ** par décision utilisateur ; DEPLOY-001 **CONTRAINTE ACTÉE** ; DEPLOY-002 **EXCEPTION TEMPORAIRE APPROUVÉE POUR PILOTE CONTRÔLÉ**. OPS-102 reste non satisfait et ce document ne ferme aucun gate de test ou de production.

## API-001 [ADOPTÉ] — Backend complet sans frontend
- **Keycloak** est le serveur IAM (OIDC/OAuth 2.0, WebAuthn, compte et sessions). Ses API administratives/protocolaires fonctionnent sans **notre** console. L'expérience interactive standard de connexion Keycloak reste disponible là où OIDC impose un parcours humain.
- **Control plane NestJS** = processus déployable autonome, API REST versionnée et OpenAPI 3.1. Il est seul propriétaire de sa base PostgreSQL, de l'identité globale Monarque, des registres de clients/approbations, événements et audit.
- **Console Next.js** = consommateur facultatif des API du control plane ; aucun droit spécifique à une route GUI ; aucun import Next.js ou module UI dans le package API ; aucun job métier dans le frontend.
- Toutes les tâches applicatives (provisioning, suspension, gouvernance, recovery d'accès app, approbations, fédérations contrôlées, audit et événements) sont actionnables par API avec scopes/RBAC et étape de revalidation si sensibles.
- **La console Keycloak native ne doit pas être exposée publiquement**, et le control plane n'accède à Keycloak que par interfaces supportées (Admin REST/protocoles), pas par mutation directe de ses tables.
- Conception pour API consommateurs Web BFF, Android/iOS, desktop, M2M; pas de client secret dans applications publiques.

**Preuve de recette :** démarrer control plane et Keycloak sans Next.js; scripts HTTP clients de référence couvrent tous les workflows V1; API ne dépend ni d'un build Next.js ni d'un navigateur pour les opérations machines; Web login interactif conservé comme parcours IAM normal.

## DEPLOY-001 [ACTÉ] — Départ sur Hostinger existant
- Debian KVM2 héberge déjà les sites de MonarQue Group et HappiGuest. Déployer **isolément** Keycloak, control plane et deux bases PostgreSQL logiques séparées, avec utilisateurs/volumes/secrets et ressources limites. Séparation de DB logique sur le même hôte **n'est pas haute disponibilité**.
- Domaine `auth.monarquegrp.com` souhaité; DNS/TLS et route proxy à vérifier. Pas d'installation de deuxième reverse proxy qui prend 80/443 sans audit; pas de redémarrage destructif.
- Budget additionnel <100 USD/mois, **0 nouveau serveur jusqu'en mars 2027**. Un ou deux hôtes supplémentaires envisagés à partir de mars, non contractés ni budgétés.
- Mode production Keycloak (TLS/hostname corrects), pas `start-dev` exposé; secrets hors Git, administration via VPN ou réseau privé, sauvegardes chiffrées hors hôte si disponibles et conformes au traitement.
- Mesurer RAM/CPU/disque **restants**, pas seulement KVM2 commercial; simulation de charge pour ne pas dégrader les sites existants.

## DEPLOY-002 [À APPROUVER / NON LEVÉ] — Exception à OPS-102
- OPS-102 exige actuellement **au moins deux hôtes Keycloak indépendants**, protection DB par réplication/failover et LB sans point de panne unique pour l'ouverture aux identités réelles multi-apps.
- Un seul KVM2 partagé **ne respecte pas** cette exigence, même si deux instances Keycloak tournent dans des conteneurs différents. Ne pas changer le statut OPS-102 à « satisfait » ni promettre la disponibilité OPS-103.
- **Option préférée** : environnement technique, démonstration et qualification G6 avec données synthétiques avant mars, puis mise en service multi-apps après HA démontrée lorsque hôtes disponibles.
- **Alternative approuvée le 20/12/2026 par instruction explicite du propriétaire** : exception temporaire à la règle interne OPS-102 pour un pilote contrôlé sur l'hôte unique. Cette décision n'annule pas OPS-102, ne le marque pas satisfait et n'autorise ni SLA, ni usage commercial, ni données RH réelles. Elle exige un journal des risques, des sauvegardes/restaurations testées, la surveillance, un rollback documenté, un périmètre d'utilisateurs limité et un plan de migration daté vers la HA. Tout élargissement multi-application ou commercial requiert une nouvelle décision de lancement.
- Une exception à un gate **interne** n'annule aucune obligation légale externe. Aucun géoblocage artificiel de CI/CD ne remplace la revue de conformité.
- Tester avant cutover du mono-hôte vers multi-hôtes : clés, issuer constant, cookies/domaines, cache/discovery, session failover, PostgreSQL HA, restauration, rollback et SLO mesurés.

### DEPLOY-003 — Portée de la dérogation temporaire

La dérogation permet de poursuivre la préparation et, après clôture des autres preuves G4/G6, un pilote technique contrôlé sur le VPS unique. Elle ne transforme pas l'hôte unique en architecture HA et ne permet pas de présenter Monarque Auth comme une plateforme de production à disponibilité garantie. Les preuves DNS/TLS, SMTP, secrets, restauration, sécurité, qualification Keycloak et parcours SIPER restent obligatoires avant tout trafic réel.

## Référence
https://www.keycloak.org/server/configuration-production
https://www.keycloak.org/server/configuration
https://www.rfc-editor.org/rfc/rfc9700.html
