# 10 — MonarQue Investment Circle : contrat natif Monarque Auth / API First

**31 octobre 2026 | statut : décision d'intégration adoptée, implémentation et qualification non réalisées.** Document inter-dépôts conforme aux décisions v0.4; amendement explicite du pilote G7 dans [11](11_AMENDEMENT_G7_PILOTE_MIC.md).

## Objet
Permettre au portail **MonarQue Investment Circle (MIC)**, V1 complète sans MVP, de s'appuyer sur **Monarque Auth** comme **unique autorité d'identité**. Le service Rust Axum MIC doit rester intégralement API First et exploitable **sans interface Leptos**, mais il n'est **pas** un fournisseur d'identité autonome.

- Dépôt MIC : https://github.com/jupi-z/MonarQue-Investment-Circle-
- Contrat MIC : `docs/architecture/API_FIRST_CONTRAT_V1.md`, ADR-017 à 019.
- Dépôt Auth : Keycloak adopté comme moteur IAM, control plane NestJS/TypeScript selon ARCH-001/002; il demeure **uniquement spécifié**, non implémenté.
- Le choix Rust-only MIC ne modifie PAS la décision TypeScript/NestJS **dans Monarque Auth**, dépôt distinct.

## Répartition de l'autorité
| Objet | Propriétaire |
|---|---|
| Mot de passe, passkey, MFA, reset, vérification e-mail, session SSO/IdP | Keycloak via Monarque Auth |
| `monarque_user_uuid` immuable, liens `(issuer,sub)`, app registrations, suspension/approbation centrale | Control plane Monarque Auth |
| `mic_principal_id`, invitation privée, preuve d'acceptation charte, OWNER/DG/MEMBER, suspension locale, grants, projets et documents | API MIC |
| Session Web BFF (cookie), tokens OAuth serveur, interactions Web | Client MIC Leptos+BFF |
| Permis d'accès aux documents/questions/réunions | MIC, jamais tiré du seul ID Token ou d'un rôle global de Keycloak |

**Invariant :** un compte Monarque Auth authentifié n'est pas automatiquement membre de MIC. La création/suspension d'un compte global est distincte de l'inscription/suspension MIC. L'e-mail n'est jamais clé primaire de liaison.

## Enregistrement des clients, par environnement
1. **MIC Web/BFF** : client confidentiel OIDC Authorization Code + PKCE S256, redirect URIs exactes, `state`, `nonce`, protection d'injection/mixup, tokens côté serveur et cookies de sessions durcis.
2. **MIC API (resource server)** : audience propre `mic-api` (nom final par registre), validation access token issuer/audience/signature/alg/expiration/JWKS. ID Tokens non autorisés pour accès API.
3. **MIC Worker** : `client_credentials` avec permissions très restreintes seulement si une interaction M2M Auth est nécessaire; ne jamais créer un utilisateur humain fictif pour tâches.
4. **MIC Mobile futur** : par plateforme et environnement, client OAuth public, navigateur système, Authorization Code + PKCE; aucun client secret embarqué.
5. Aucun enregistrement de client OAuth anonyme. Séparer dev, staging et prod par realm/clients/configs conformément à PROTO-105/ARCH-007.
6. La création d'une application, de son client et de ses audiences est un **événement Monarque Auth contrôlé**, pas un droit automatique du rôle `OWNER` de MIC.

## Séquence invitation / SSO / autorisation
1. DG prépare invitation dans MIC; Président–Super Admin `OWNER` approuve selon charte; token MIC à usage unique et expiration.
2. Le membre suit le lien MIC; le BFF le redirige vers Auth. Le compte global existant s'authentifie; un nouveau compte suit le parcours Auth autorisé (email vérifié). Le lien MIC ne crée pas d'autorisation Auth implicite.
3. Retour via Authorization Code + PKCE; BFF valide `state/nonce/iss` et échange côté serveur. API MIC reçoit uniquement access token de bonne audience.
4. MIC exige invitation encore valide, identité OIDC vérifiée, `email_verified` selon politique Auth et preuve d'association par possession/confirmation; puis crée un `mic_principal_id` et lie `(iss,sub)`.
5. Les permissions (projets, versions, documents) restent locales et explicites. Les changements d'email/username n'altèrent pas `mic_principal_id`.
6. Révocation MIC = droits locaux refusés sans supprimer le compte Auth et sans empêcher les autres produits du groupe.

## États et panne
- Login/SSO ou échange d'autorisation Auth indisponible : nouvelle connexion humaine impossible. **Pas de mot de passe de secours MIC**.
- MIC Axum démarre et continue ses traitements internes sans Leptos, y compris lorsque Auth est temporairement indisponible; cela ne signifie pas que toute route authentifiée reste utilisable.
- MIC API valide hors ligne les JWT qui ont encore une preuve cryptographique et un `aud` valides, dans une fenêtre bornée; la suspension globale peut ne pas se propager avant expiration sauf introspection/backchannel; définir les seuils et tests avant qualification.
- Actions critiques OWNER/administration nécessitant un état Auth récent : refuser si vérification indisponible.
- Journaux Auth et MIC distincts, corrélés par identifiants techniques non sensibles et timestamps, pas par secrets ni e-mails publiés.
- Adapter le service global Auth aux exigences multi-app de haute disponibilité OPS-102 : deux nœuds Keycloak sur hôtes indépendants et protection DB, sans présumer que le seul KVM2 partagé satisfait ce critère.

## Exigences de test G6 puis G7
**G6 — Auth avant pilote réel MIC :** installer/qualifier moteur et control plane, issuer/discovery, JWKS et rotation, pairwise, email verified, invitations/inscription, MFA, récupérations, fédération, M2M, logout, révocation, sauvegardes et clients de référence **autres que MIC**; contrôle de sécurité et disponibilité documenté.

**Intégration ultérieure MIC** (la priorité MIC comme premier pilote G7 du 31/10/2026 a été remplacée par les décisions 17–18) : tests bout en bout MIC + Auth, identités réelles seulement après le pilote SIPER, décisions de lancement et tests de sécurité applicables :
- Même personne a compte Auth valide mais aucun droit MIC => refus.
- `(iss,sub)` lié au mauvais utilisateur / email identique => refuser, jamais fusionner.
- OWNER MIC n'obtient pas `realm-admin`, ni accès à une autre application.
- Session Web BFF ne fuit aucun token; API rejette ID Token, token expiré ou mauvaise audience.
- Suspendre accès MIC n'affecte pas autres apps; suspendre globalement Auth respecte politique de fenêtre de révocation.
- Nouvelle connexion pendant panne Auth échoue; API headless et outbox continuent autant que sûr.
- Restaurations, anti-CSRF, tests des PDF privés, OAuth PKCE et logs.

## Séquencement validé pour un développeur unique

**Monarque Auth d'abord, SIPER comme premier consommateur, Investment Circle ensuite.** Aucun code MIC ne sera développé en parallèle de la livraison Auth centrée SIPER. La description MIC reste un **contrat de référence** ; elle ne commande pas de démarrer le dépôt Rust. Après G6, le pilote réel SIPER est exécuté selon les décisions 17–18 ; MIC est reporté après validation de ce parcours.

## Gouvernance de réalisation
- **Aucun code Auth autorisé avant G5** selon `AGENTS.md`; la décision utilisateur approuve l'**intégration**, pas la réussite des tests G0–G4.
- MIC peut construire son API Rust et la tester avec issuer OIDC synthétique strictement isolé et non déployé comme auth de production; ne pas laisser de bypass debug.
- La V1 complète de MIC, livrée à des utilisateurs réels, dépend de la V1 Auth qualifiée et du pilote G7.
- Ne pas changer Monarque Connect, THYSLO ou autres dépôts; étude Connect reste prioritaire, sans migration autorisée.
- Aucun composant transactionnel de financement dans MIC.

## Sources
- Décisions du dépôt Auth : `docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md`
- Contrôles Auth : `docs/09_CRITERES_DE_QUALIFICATION_V1.md`
- RFC 9700 https://www.rfc-editor.org/rfc/rfc9700.html
- RFC 10017 https://www.rfc-editor.org/rfc/rfc10017.html
- RFC 8252 https://www.rfc-editor.org/rfc/rfc8252.html
