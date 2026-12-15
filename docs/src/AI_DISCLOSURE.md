# Utilisation de l'IA générative

Le projet **TekMove** a fait usage de l'IA générative dans le cadre de son développement et de sa documentation. Cette page liste, partie par partie, l'outil utilisé, ce qu'il a produit et la PR qui contient les changements.

## Outils utilisés

| Outil | Mode d'utilisation | Parties concernées |
| --- | --- | --- |
| Google Gemini | Conversation, aucun agent | Documentation, schéma JSON des universités, générateur d'étudiants |
| Claude Code (Anthropic) | Agent dans le dépôt, avec recherche internet pour les données | Données des universités, back-end, front-end (palette de couleurs, tests), application mobile, documentation |

## Back-end

| Partie concernée | IA et outil | Ce qui a été fait | PR |
| --- | --- | --- | --- |
| Initialisation du projet back-end (Node.js, Fastify, PostgreSQL, Prisma, Docker) | Aucune | Création du projet back-end par l'équipe : structure des dossiers, serveur Fastify, connexion à PostgreSQL avec Prisma, première migration et `Dockerfile`. | [#37](https://github.com/TekMove/TekMove/pull/37) |
| Comptes et connexion (`auth`, `users`) | Claude Code, agent | Les routes `POST /api/auth/login` et `GET` des comptes ont été écrites par l'équipe. L'agent a complété le reste du CRUD des comptes (liste, modification, suppression) sur le même modèle, relu et testé par l'équipe. | [#44](https://github.com/TekMove/TekMove/pull/44) |
| Fonction `weightedSampleWithoutReplacement` | Google Gemini, aucun agent | Génération de la fonction de mappage des vœux du générateur d'étudiants en fonction du score attribué aux universités. | [#49](https://github.com/TekMove/TekMove/pull/49) |
| Notifications push (`back-end/src/lib/apns.ts`, `/api/me/push-tokens`) | Claude Code, agent | Première version de l'envoi des notifications APNs et de ses tests générée par l'agent, puis corrigée et intégrée par l'équipe. | [#67](https://github.com/TekMove/TekMove/pull/67) |

## Front-end

| Partie concernée | IA et outil | Ce qui a été fait | PR |
| --- | --- | --- | --- |
| Palette de couleurs de la charte graphique | Claude Code, agent | Réflexion menée avec l'IA pour définir la palette de couleurs du site. | [#38](https://github.com/TekMove/TekMove/pull/38) |
| Tests du front-end (Vitest, Testing Library) | Claude Code, agent | Tests unitaires et tests de composants (pages, espace étudiant, administration, connexion, carte, appels à l'API), écrits en majorité par l'agent. | [#73](https://github.com/TekMove/TekMove/pull/73) et [#88](https://github.com/TekMove/TekMove/pull/88) |

## Application mobile

Dépôt séparé : [TekMoveMobile](https://github.com/TekMove/TekMoveMobile).

| Partie concernée | IA et outil | Ce qui a été fait | PR |
| --- | --- | --- | --- |
| Initialisation du projet iOS (Swift, SwiftUI) | Aucune | Création du projet Xcode et des pages vierges de l'application, par l'équipe. | [#6](https://github.com/TekMove/TekMoveMobile/pull/6) |
| Navigation entre les pages de l'application | Aucune | Système de navigation entre les pages (onglets et passage du catalogue à la fiche destination), par l'équipe. | [#6](https://github.com/TekMove/TekMoveMobile/pull/6) |
| Tests de l'application (Swift Testing, XCUITest) | Claude Code, agent | Tests unitaires (décodage, formatage, cache) et tests d'interface avec audit d'accessibilité automatique, écrits par l'agent et relus par l'équipe. | [#6](https://github.com/TekMove/TekMoveMobile/pull/6), [#7](https://github.com/TekMove/TekMoveMobile/pull/7), [#8](https://github.com/TekMove/TekMoveMobile/pull/8) et [#11](https://github.com/TekMove/TekMoveMobile/pull/11) |
| CI mobile (`.github/workflows/ci.yml`) | Claude Code, agent | Workflow (lint swift-format, build, tests sur simulateur, build simulateur à chaque merge) généré par l'agent, puis débogué par l'équipe sur GitHub Actions (choix automatique du simulateur). | [#9](https://github.com/TekMove/TekMoveMobile/pull/9), [#10](https://github.com/TekMove/TekMoveMobile/pull/10) |

## Données

| Partie concernée | IA et outil | Ce qui a été fait | PR |
| --- | --- | --- | --- |
| Recherche initiale des 100 universités (`universities.json`) | Claude Code, agent avec recherche internet | Recherche sur internet des 100 universités : noms, photos sourcées (auteur, licence et page d'origine) et coût de la vie estimé. Les sources et la méthode sont détaillées dans [Sources des données](./SOURCES.md#usage-de-lia). | [#52](https://github.com/TekMove/TekMove/pull/52) |
| Schéma JSON `universities-schema.json` | Google Gemini, aucun agent | Génération du schéma de validation JSON à partir du schéma Prisma des universités. | [#48](https://github.com/TekMove/TekMove/pull/48) |

## Documentation

| Partie concernée | IA et outil | Ce qui a été fait | PR |
| --- | --- | --- | --- |
| `CICD.md`, `CONTRIBUTING.md`, `DEPLOYMENT.md`, `README.md` | Google Gemini, aucun agent | Correction orthographique et syntaxique, reformulation et amélioration de la mise en forme Markdown, cohérence et lisibilité. Génération des diagrammes Mermaid à partir du schéma Prisma. | [#75](https://github.com/TekMove/TekMove/pull/75), [#77](https://github.com/TekMove/TekMove/pull/77), [#78](https://github.com/TekMove/TekMove/pull/78), [#80](https://github.com/TekMove/TekMove/pull/80) et [#107](https://github.com/TekMove/TekMove/pull/107) |
| Documentation des nouvelles fonctionnalités (`ARCHITECTURE.md`, `ADMIN_GUIDE.md`, `DECISIONS.md`, `SOURCES.md`, etc.) | Claude Code, agent | À chaque nouvelle fonctionnalité, rédaction ou mise à jour de la documentation correspondante, pour qu'elle reste cohérente avec le code : tours d'affectation, gestion des universités par l'administration, tests de bout en bout, complexité et temps de calcul des algorithmes, règles sur les photos. | [#100](https://github.com/TekMove/TekMove/pull/100), [#103](https://github.com/TekMove/TekMove/pull/103), [#119](https://github.com/TekMove/TekMove/pull/119), [#120](https://github.com/TekMove/TekMove/pull/120) et [#121](https://github.com/TekMove/TekMove/pull/121) |

## Encadrement de l'IA

* L'IA n'a jamais fusionné de code : chaque changement passe par une branche liée à une issue, puis par une PR relue par un membre de l'équipe.
* Les commits et les fusions sont faits par l'équipe, après une CI verte (lint, tests, accessibilité).
* Les choix de conception (algorithmes, règle anglais TOEIC/IELTS, tours d'affectation) sont décidés par l'équipe et expliqués dans les [décisions d'architecture](./DECISIONS.md).
