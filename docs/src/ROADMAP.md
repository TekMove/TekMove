# Roadmap

Cette page résume ce qui a été fait sur TekMove et ce qu'il reste à faire jusqu'à la soutenance, fin janvier 2027. Le suivi détaillé se fait dans les issues du dépôt [web](https://github.com/TekMove/TekMove/issues) et du dépôt [mobile](https://github.com/TekMove/TekMoveMobile/issues), et dans l'onglet **Roadmap** du GitHub Project.

*Dernière mise à jour : 15 décembre 2026.*

## Vue d'ensemble

| Étape | Période | État |
|---|---|---|
| 1. Architecture et charte graphique | Octobre 2026 | Terminé |
| 2. Données | Novembre 2026 | Terminé |
| 3. Back-end et moteur d'affectation | Octobre à novembre 2026 | Terminé |
| 4. Site web | Octobre à novembre 2026 | Terminé |
| 5. Mise en ligne, qualité et documentation | Novembre à décembre 2026 | Terminé pour le web, quelques documents restants |
| 6. Application iOS | Depuis décembre 2026 | **En cours** |
| 7. Finalisation et soutenance | Janvier 2027 | À venir |

## Ce qui a été fait

### 1. Architecture et charte graphique

- Choix de la stack : Next.js, Fastify, Prisma et PostgreSQL ([décisions](./DECISIONS.md)).
- Maquettes et charte graphique de l'école ECCSYS ([#1](https://github.com/TekMove/TekMove/issues/1), [#5](https://github.com/TekMove/TekMove/issues/5)).
- Schéma de la base de données ([#4](https://github.com/TekMove/TekMove/issues/4)) et lancement avec Docker Compose ([#22](https://github.com/TekMove/TekMove/issues/22)).

### 2. Données

- 100 universités réelles et sourcées, sur tous les continents habités ([#3](https://github.com/TekMove/TekMove/issues/3)).
- Générateur de 1000 étudiants fictifs, reproductible avec une graine ([#6](https://github.com/TekMove/TekMove/issues/6)).

### 3. Back-end et moteur d'affectation

- Comptes, connexion et permissions ([#35](https://github.com/TekMove/TekMove/issues/35)), routes de l'API ([#21](https://github.com/TekMove/TekMove/issues/21)).
- Règles configurables et critères ajoutés sans modifier le code ([#20](https://github.com/TekMove/TekMove/issues/20), [#59](https://github.com/TekMove/TekMove/issues/59)).
- Deux algorithmes : Gale-Shapley et Boston ([#9](https://github.com/TekMove/TekMove/issues/9), [#10](https://github.com/TekMove/TekMove/issues/10), [#11](https://github.com/TekMove/TekMove/issues/11)).

### 4. Site web

- Carte du monde interactive et vue Liste équivalente ([#42](https://github.com/TekMove/TekMove/issues/42)).
- Espaces étudiant et administration ([#7](https://github.com/TekMove/TekMove/issues/7), [#8](https://github.com/TekMove/TekMove/issues/8), [#68](https://github.com/TekMove/TekMove/issues/68)).

### 5. Mise en ligne, qualité et documentation

- Déploiement automatique ([#16](https://github.com/TekMove/TekMove/issues/16)) et première version, `v0.9`, le 2 décembre.
- Affectation en plusieurs tours ([#84](https://github.com/TekMove/TekMove/issues/84)), modules des universités ([#86](https://github.com/TekMove/TekMove/issues/86)), édition des fiches par l'administration ([#85](https://github.com/TekMove/TekMove/issues/85)).
- Tests du front, de bout en bout et des algorithmes ([#82](https://github.com/TekMove/TekMove/issues/82), [#111](https://github.com/TekMove/TekMove/issues/111)), couverture suivie avec Codecov ([#127](https://github.com/TekMove/TekMove/issues/127)).
- Accessibilité : contrôles en CI ([#70](https://github.com/TekMove/TekMove/issues/70)), déclaration ([#29](https://github.com/TekMove/TekMove/issues/29)) et audit du site au clavier ([#112](https://github.com/TekMove/TekMove/issues/112)).
- Guides étudiant et administrateur ([#23](https://github.com/TekMove/TekMove/issues/23), [#24](https://github.com/TekMove/TekMove/issues/24)), version `v1.0` le 14 décembre.

### 6. Application iOS, première partie

- Fondations de l'application en SwiftUI ([#101](https://github.com/TekMove/TekMove/issues/101)).
- Catalogue, filtres, fiches et consultation hors connexion ([#102](https://github.com/TekMove/TekMove/issues/102)).
- Connexion et dossier de l'étudiant ([#104](https://github.com/TekMove/TekMove/issues/104)).
- CI mobile : lint, tests et build pour simulateur ([#105](https://github.com/TekMove/TekMove/issues/105)).

## Ce qu'il reste à faire

### Application iOS (priorité)

| Ordre | Tâche | Issue |
|---|---|---|
| 1 | Saisie et classement des vœux, synchronisés avec le site | À créer |
| 2 | Résultat de l'affectation, avec l'explication vœu par vœu | À créer |
| 3 | Carte des destinations | À créer |
| 4 | Notification à la publication des résultats (l'envoi côté serveur est déjà prêt) | À créer |
| 5 | Accessibilité : VoiceOver, tailles de texte dynamiques, zones tactiles de 44 pt | [mobile #3](https://github.com/TekMove/TekMoveMobile/issues/3), [#112](https://github.com/TekMove/TekMove/issues/112) |
| 6 | Documentation technique, guide utilisateur et dépendances de l'application | [#83](https://github.com/TekMove/TekMove/issues/83), [#113](https://github.com/TekMove/TekMove/issues/113), [#126](https://github.com/TekMove/TekMove/issues/126) |

### Finalisation du projet

| Tâche | Issue |
|---|---|
| `CHANGELOG.md` | [#90](https://github.com/TekMove/TekMove/issues/90) |
| Déclaration de l'usage de l'IA dans le README, avec un lien vers la [page dédiée](./AI_DISCLOSURE.md) | À créer |
| Fin de la documentation technique | [#26](https://github.com/TekMove/TekMove/issues/26) |
| Placement du focus et annonces aux lecteurs d'écran après une action, sur le site | À créer |
| Nouvelle version du web et première version du mobile, taguées | [#14](https://github.com/TekMove/TekMove/issues/14) |
| Préparation de la démo web et mobile | À créer |

## Idées pour la suite

Ces idées vont au-delà du sujet et ne sont pas planifiées :

- **Interface en anglais**, sur le site puis sur mobile, pour les étudiants internationaux.
- **Application Android**, qui utiliserait la même API.
- **Export des résultats** en CSV pour l'administration.
- **Période de saisie des vœux**, avec une date d'ouverture et une date de clôture.
- **Troisième algorithme** d'affectation, pour enrichir le comparatif.
- **Thème sombre**, avec des contrastes vérifiés comme ceux du thème clair.

## Contribuer

Pour une première contribution, choisir une issue avec le label `good first issue`, sur le dépôt [web](https://github.com/TekMove/TekMove/issues?q=is%3Aopen+label%3A%22good+first+issue%22) ou [mobile](https://github.com/TekMove/TekMoveMobile/issues?q=is%3Aopen+label%3A%22good+first+issue%22), puis suivre le [guide de contribution](./CONTRIBUTING.md).
