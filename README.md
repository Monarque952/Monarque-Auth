# Monarque Auth

**État du projet : décisions architecturales v0.4 (18 octobre 2026) — pré-implémentation.**

Monarque Auth est le futur service autonome d'identité, d'authentification et d'accès de **Monarque Group / LTEX**. Il doit être auto-hébergeable, accessible par protocoles ouverts et réutilisable par les applications du groupe et les partenaires expressément autorisés.

> **Ce dépôt contient pour l'instant uniquement des spécifications.** Aucune version du service, de Keycloak ou de la console n'est déployée ni qualifiée. Le développement n'est pas autorisé avant validation explicite du cahier d'architecture normatif.

## Stack technologique ratifiée — 31 octobre 2026

- **IAM : Keycloak**, moteur autonome d'identité, OIDC/SSO et facteurs d'authentification.
- **Control plane : NestJS + TypeScript**, monolithe modulaire propriétaire de gouvernance et des accès globaux.
- **Persistance : PostgreSQL distinct** pour Keycloak et le control plane.
- **Premier consommateur : SIPER**, service autonome de gestion du personnel ; MonarQue Investment Circle sera intégré ultérieurement. Les applications consomment Monarque Auth via OIDC/OAuth et ne possèdent pas d'authentification locale concurrente.
- **Statut de l'exécution :** aucune version de Monarque Auth n'est pour autant implémentée ou qualifiée. Les gates documentaires et les essais de sécurité restent exigés.

[Décision de ratification de la stack](docs/12_RATIFICATION_STACK_TECHNIQUE_2026-10-31.md)

## Priorité de réalisation — développeur unique + Codex

**La construction est séquentielle : Monarque Auth en premier, SIPER comme premier consommateur, puis extension progressive à Investment Circle, Monarque Connect et aux autres produits.** Terminer les spécifications, les gates G0–G5, puis le code et la qualification **G6** de Monarque Auth ; seulement après, construire Investment Circle et effectuer son pilote réel **G7**.

Ce changement concerne l'ordre de réalisation, pas la stack ni les contrôles techniques : [décision de priorisation](docs/13_PRIORITE_SEQUENTIELLE_MONARQUE_AUTH_AVANT_MIC.md).

## Décisions déjà confirmées

- **Compte global** pour les personnes, avec profils et autorisations propres à chaque application.
- **SSO V1**, accès Web, Android/iOS, desktop et communications machine-à-machine.
- **Mot de passe, passkeys, fédération d'entreprise**, MFA adaptée au risque ; email vérifié obligatoire pour les comptes humains locaux en V1.
- **Inscriptions publiques ou sur invitation** selon la politique des applications ; contrôle d'accès indépendant de l'authentification.
- **Organisations, établissements, appartenances et permissions métier détenus par chaque application**, jamais transférés implicitement dans Monarque Auth.
- **Administration centrale et administration déléguée**, console complète pour les fonctions effectivement comprises dans la V1.
- **Code et infrastructure maîtrisés**, hébergement VPS/serveur dédié, sécurité, confidentialité, fiabilité et évolutivité comme exigences prioritaires.
- **Keycloak est retenu comme moteur IAM** ; sa version, son déploiement et sa sécurité restent soumis aux gates de qualification. Les contrats publics doivent rester indépendants des structures internes du moteur.
- **Nouvelles applications : intégration native** dès leur conception. Applications existantes : stratégie de transition distincte.
- **SIPER** est le premier consommateur applicatif retenu pour valider Monarque Auth ; Monarque Connect reste un cas d'étude d'intégration ultérieur.
- **SIPER est le premier consommateur applicatif réel** après qualification technique G6 de Monarque Auth. Investment Circle reste le consommateur suivant selon son propre contrat OIDC.
- **THYSLO** constitue un cas de conception futur ; comptes adultes dans Monarque Auth, profils enfants et autorisations parentales dans THYSLO, sous réserve des validations nécessaires.

## Documentation

| Document | Contenu |
|---|---|
| [01 — Cadrage normatif](docs/01_CADRAGE_NORMATIF.md) | ADR, exigences, frontières et décisions ouvertes |
| [02 — Structure du cahier d'architecture](docs/02_STRUCTURE_CAHIER_ARCHITECTURE.md) | 28 chapitres et critères de production documentaire |
| [03 — Risques et portes de validation](docs/03_RISQUES_ET_GATES.md) | Menaces, tensions, conditions Go/No-Go |
| [04 — Intégration Monarque Connect](docs/04_INTEGRATION_MONARQUE_CONNECT.md) | Compatibilité, mapping d'identités, scénarios de transition |
| [05 — Évaluation de Keycloak](docs/05_EVALUATION_KEYCLOAK.md) | Critères de comparaison, preuves POC et décision finale |
| [06 — Sources](docs/06_SOURCES.md) | Standards, documentation officielle et sources projet |
| [07 — Nouvelles applications et pilote](docs/07_NOUVELLES_APPLICATIONS_ET_PILOTE.md) | Contrat greenfield, THYSLO, qualification V1 puis pilote |
| [17 — Priorité SIPER premier consommateur](docs/17_PRIORITE_SIPER_PREMIER_CONSOMMATEUR.md) | SIPER devient le premier consommateur de Monarque Auth |
| [12 — Stack technologique ratifiée](docs/12_RATIFICATION_STACK_TECHNIQUE_2026-10-31.md) | Confirmation Keycloak + NestJS/TypeScript, client MIC Rust |
| [10 — Contrat d'intégration Investment Circle](docs/10_INTEGRATION_MONARQUE_INVESTMENT_CIRCLE.md) | API headless, OIDC/BFF et frontières des données avec MIC |
| **[11 — Amendement pilote G7 MIC](docs/11_AMENDEMENT_G7_PILOTE_MIC.md)** | **Remplace explicitement la condition chronologique « projet créé après Auth V1 » ; ne remplace pas G6** |
| **[08 — Décisions adoptées](docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md)** | **Architecture, versions, standards, comptes, sécurité, infrastructure** — prévaut sur les anciennes propositions |
| [09 — Qualification V1](docs/09_CRITERES_DE_QUALIFICATION_V1.md) | Gates G0–G7, preuves de conformité, Go/No-Go |

**Précédence au 18/12/2026 :** le document 17 désigne SIPER comme premier consommateur. Les documents 10–11 restent normatifs pour le contrat MIC, mais leur priorité de pilote est remplacée par le document 17. Les décisions 08 et critères 09 restent normatifs pour tout autre domaine. Aucun logiciel Auth n'est encore livré.

**Sémantique des documents :** `[VALIDÉ]` = décision confirmée ; `[PROPOSÉ]` = exigence technique encore soumise à approbation ; `[OUVERT]` = décision à prendre ; `[À VÉRIFIER]` = point sans preuve suffisante.

## Nouveau cadrage V1 — décisions du 31 octobre 2026

**Full API First est une exigence non négociable.** Keycloak fournit l'IAM et les protocoles OIDC/OAuth, tandis que le control plane **NestJS/TypeScript est un backend totalement autonome**. Toutes les fonctions métier et d'administration sont accessibles par API sécurisée, sans nécessiter la console Next.js. Les pages de connexion OIDC interactives du moteur IAM restent possibles pour l'authentification humaine. La console est un **client facultatif**, pas une dépendance du backend.

**Hébergement initial :** VPS Hostinger KVM2 Debian existant, partagé avec MonarQue Group et HappiGuest, aucun nouveau serveur financé avant mars 2027, budget additionnel <100 USD/mois. **Domaine :** `auth.monarquegrp.com` (DNS/TLS à vérifier). Hostinger Mail, bilinguisme français/anglais, compte global minimal, administrateur central unique, recovery renforcé. **Objectif V1 :** avant le 31 janvier 2027, non garanti.

**Limite majeure :** la topologie sur un seul VPS ne satisfait pas la haute disponibilité de la décision OPS-102. G2/G4 doivent en mesurer les conséquences ; toute exception pour les comptes réels multi-applications requiert un accord distinct et explicite. Aucun SLA 99,9 % / RPO 15min / RTO 60min n'est prouvé.

### Documents de cadrage du 31 octobre

- [**Cahier normatif 00–27 : 28 chapitres de travail**](docs/normatif-v1/README.md), avec annexes des API, données, topology et tests. **Non encore approuvé en G1.**
- [Décisions détaillées de produit et budget](docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md).
- [ADR Full API / VPS mono-hôte / risque OPS-102](docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md).
- [Gates et objectif du 31 janvier 2027](docs/16_GATES_ET_ECHEANCE_JANVIER_2027.md).

**Ordre de travail :** revue normative G1 → POC Keycloak G2 + étude Connect G3 + audit VPS G4 → autorisation écrite G5 → développement complet Auth → qualification G6 → seulement ensuite développement MIC et pilote G7. **Pas de code applicatif avant G5.**

## Gouvernance et démarrage du code

1. Transformer le cadrage en **cahier normatif complet**, sans mélanger les exigences approuvées et les choix non décidés.
2. Qualifier la version corrigée de Keycloak retenu sur des essais reproductibles.
3. Figer le modèle d'identité, les protocoles, la politique de sessions/révocation, la confidentialité, les garanties de disponibilité et les contrats d'intégration.
4. Faire approuver les ADR bloquantes et les critères de sécurité/exploitation.
5. **Seulement après approbation explicite**, créer le plan de réalisation et commencer l'implémentation.

Voir [AGENTS.md](AGENTS.md) pour les consignes permanentes de contribution applicables aux assistants de développement.

---

**Dépôt privé** : [jupi-z/Monarque-Auth](https://github.com/jupi-z/Monarque-Auth). Ces spécifications ne constituent ni un logiciel opérationnel, ni une certification de sécurité, ni une validation juridique.
