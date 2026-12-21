# Monarque Auth

**État du projet : G6 technique synthétique PASS ; G7 SIPER réel non exécuté et production NO-GO.**

Monarque Auth est le futur service autonome d'identité, d'authentification et d'accès de **Monarque Group / LTEX**. Il doit être auto-hébergeable, accessible par protocoles ouverts et réutilisable par les applications du groupe et les partenaires expressément autorisés.

> **G6 est qualifié techniquement en CI isolée avec des données synthétiques.** Aucun service Auth n'est déployé ou qualifié pour un usage réel ; G7 doit encore être exécuté contre un environnement SIPER autorisé.

## Stack technologique ratifiée — 31 octobre 2026

- **IAM : Keycloak**, moteur autonome d'identité, OIDC/SSO et facteurs d'authentification.
- **Control plane : NestJS + TypeScript**, monolithe modulaire propriétaire de gouvernance et des accès globaux.
- **Persistance : PostgreSQL distinct** pour Keycloak et le control plane.
- **Premier consommateur : SIPER**, service autonome de gestion du personnel ; MonarQue Investment Circle sera intégré ultérieurement. Les applications consomment Monarque Auth via OIDC/OAuth et ne possèdent pas d'authentification locale concurrente.
- **Statut de l'exécution :** la base Auth SIPER-first est implémentée et G6 est PASS en CI synthétique (`583d7a170c0a9237f08574e44f2b44e592ef5050`). Elle n'est pas déployée ni approuvée pour un usage réel ou de production ; G4, G7 et le Go/No-Go restent obligatoires.

[Décision de ratification de la stack](docs/12_RATIFICATION_STACK_TECHNIQUE_2026-10-31.md)

## Priorité de réalisation — développeur unique + Codex

**La construction est séquentielle : Monarque Auth centrée sur SIPER, SIPER comme premier consommateur réel après G6, puis extension progressive aux autres produits.** Le propriétaire a approuvé le cahier G1 SIPER-first et le périmètre G5 limité au développement local/CI avec comptes synthétiques. Les intégrations réelles et l'usage de production restent interdits avant qualification G6 et décision de lancement. Voir [la décision de périmètre SIPER-first](docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md) et [le plan G5](docs/normatif-v1/gates/G5_PLAN_DEVELOPPEMENT_ET_NO_GO.md).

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
| **[18 — Périmètre initial Auth centré SIPER](docs/18_PRIORITE_SIPER_ET_PERIMETRE_INITIAL_AUTH.md)** | **Première livraison Auth bornée aux besoins SIPER ; G0–G5 restent requis** |
| [12 — Stack technologique ratifiée](docs/12_RATIFICATION_STACK_TECHNIQUE_2026-10-31.md) | Confirmation Keycloak + NestJS/TypeScript, client MIC Rust |
| [10 — Contrat d'intégration Investment Circle](docs/10_INTEGRATION_MONARQUE_INVESTMENT_CIRCLE.md) | API headless, OIDC/BFF et frontières des données avec MIC |
| [11 — Amendement historique du pilote MIC](docs/11_AMENDEMENT_G7_PILOTE_MIC.md) | Amendement d'origine, priorité remplacée par les décisions 17–18 ; G6 reste requis |
| **[08 — Décisions adoptées](docs/08_DECISIONS_ARCHITECTURALES_ADOPTEES.md)** | **Architecture, versions, standards, comptes, sécurité, infrastructure** — prévaut sur les anciennes propositions |
| [09 — Qualification V1](docs/09_CRITERES_DE_QUALIFICATION_V1.md) | Gates G0–G7, preuves de conformité, Go/No-Go |
| [19 — Décision mono-hôte et OPS-102](docs/19_DECISION_DEPLOIEMENT_MONOHOTE_ET_OPS102.md) | Déploiement mono-hôte autorisé sous risque accepté ; HA future recommandée |

**Précédence au 19/12/2026 :** les documents 17–18 désignent SIPER comme premier consommateur et bornent la première livraison Auth à ce besoin. Les documents 10–11 restent des références pour MIC, après validation SIPER. Le dépôt comprend une base partielle du control plane et des POC G2; aucune fonctionnalité n'est déclarée complète ou qualifiée pour G6/production sur la seule base de ces livraisons.

**Sémantique des documents :** `[VALIDÉ]` = décision confirmée ; `[PROPOSÉ]` = exigence technique encore soumise à approbation ; `[OUVERT]` = décision à prendre ; `[À VÉRIFIER]` = point sans preuve suffisante.

## Nouveau cadrage V1 — décisions du 31 octobre 2026

**Full API First est une exigence non négociable.** Keycloak fournit l'IAM et les protocoles OIDC/OAuth, tandis que le control plane **NestJS/TypeScript est un backend totalement autonome**. Toutes les fonctions métier et d'administration sont accessibles par API sécurisée, sans nécessiter la console Next.js. Les pages de connexion OIDC interactives du moteur IAM restent possibles pour l'authentification humaine. La console est un **client facultatif**, pas une dépendance du backend.

**Hébergement initial :** VPS Hostinger KVM2 Debian existant, partagé avec MonarQue Group et HappiGuest, aucun nouveau serveur financé avant mars 2027, budget additionnel <100 USD/mois. **Domaine :** `auth.monarquegrp.com` (DNS/TLS à vérifier). Hostinger Mail, bilinguisme français/anglais, compte global minimal, administrateur central unique, recovery renforcé. **Première livraison :** recentrée sur le parcours SIPER; aucune échéance de livraison n'est promise. L'ancien objectif du 31 janvier 2027 ne constitue plus une urgence.

**Limite majeure :** la topologie sur un seul VPS ne satisfait pas la haute disponibilité de la décision OPS-102. Le propriétaire a explicitement accepté le déploiement mono-hôte le 21/12/2026 : OPS-102 reste une évolution future recommandée et un risque à mesurer, mais ne bloque plus la production à elle seule. Aucun SLA 99,9 % / RPO 15min / RTO 60min n'est encore prouvé.

### Documents de cadrage du 31 octobre

- [**Cahier normatif 00–27 : 28 chapitres de travail**](docs/normatif-v1/README.md), avec annexes des API, données, topologie et tests. **Baseline SIPER-first approuvée en G1 le 19/12/2026 ; les preuves G2–G5 restent distinctes.**
- [**Gate G5 production**](docs/normatif-v1/gates/PHASE_5_GO_NO_GO_PRODUCTION.md) : décision machine-readable, actuellement `NO-GO` tant que G4 et G6 ne sont pas qualifiés.
- [**Qualification G6 SIPER-first**](docs/normatif-v1/gates/PHASE_6_G6_SIPER_QUALIFICATION.md) : harness isolé humain/M2M et control plane, sans SIPER réel ni données RH.
- [**Pilote G7 SIPER**](docs/normatif-v1/gates/PHASE_7_G7_SIPER_PILOTE.md) : préflight et matrice de preuves du premier parcours réel, actuellement bloqués par l'autorisation et l'environnement.
- [Décisions détaillées de produit et budget](docs/14_DECISIONS_PRODUIT_EXPLOITATION_2026-10-31.md).
- [ADR Full API / VPS mono-hôte / risque OPS-102](docs/15_ADR_API_HEADLESS_ET_DEPLOIEMENT_MONOHOTE.md).
- [Gates et échéance indicative antérieure](docs/16_GATES_ET_ECHEANCE_JANVIER_2027.md).

**Ordre de travail :** revue normative G1 du périmètre SIPER → POC Keycloak G2 + étude Connect G3 + audit VPS G4 → développement Auth local/CI synthétique autorisé par G5 limité → qualification G6 → décision production mono-hôte fondée sur les risques résiduels → intégration réelle SIPER → ajout HA OPS-102 comme évolution future → extensions aux autres produits. Aucun usage réel/commercial avant les gates de production applicables.

## Licence

Monarque Auth applique la même licence source-available que SIPER ; voir [LICENSE](LICENSE). La lecture du dépôt est permise. Toute utilisation, copie, modification, test, intégration ou mise en production exige une autorisation écrite du détenteur des droits.

## Gouvernance et démarrage du code

1. Transformer le cadrage en **cahier normatif complet**, sans mélanger les exigences approuvées et les choix non décidés.
2. Qualifier la version corrigée de Keycloak retenu sur des essais reproductibles.
3. Figer le modèle d'identité, les protocoles, la politique de sessions/révocation, la confidentialité, les garanties de disponibilité et les contrats d'intégration.
4. Faire approuver les ADR bloquantes et les critères de sécurité/exploitation.
5. L'approbation limitée G5 étant acquise, poursuivre l'implémentation locale/CI avec données synthétiques selon le [plan G5](docs/normatif-v1/gates/G5_PLAN_DEVELOPPEMENT_ET_NO_GO.md); vérifier les contrôles et preuves avant de déclarer chaque capacité livrée.

Voir [AGENTS.md](AGENTS.md) pour les consignes permanentes de contribution applicables aux assistants de développement.

---

**Dépôt privé** : [jupi-z/Monarque-Auth](https://github.com/jupi-z/Monarque-Auth). Ces spécifications ne constituent ni un logiciel opérationnel, ni une certification de sécurité, ni une validation juridique.
