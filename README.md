# TekMove Web

Partie web de la plateforme de mobilité internationale **TekMove** : exploration des destinations partenaires (carte interactive et liste), classement et gestion des vœux étudiants, administration des critères/règles, et simulations d'affectation multi-tours (**Gale-Shapley** et **Boston**).

L'application mobile (iOS) des étudiants est dans un autre dépôt : [TekMove Mobile](https://github.com/TekMove/TekMoveMobile). Elle utilise la même API que le site.

> [!NOTE]
> Projet pédagogique : partenariats fictifs (les universités et données réelles associées sont sourcées, tandis que les accords d'échange, l'école ECCSYS et certains paramètres/modules sont fictifs).

## CI Status

| Component / Pipeline | Main (Production) | Dev (Development) |
| ---: | :--- | :--- |
| **Backend CI** | [![Back-end CI](https://github.com/TekMove/TekMove/actions/workflows/backend-lint.yml/badge.svg?branch=main)](https://github.com/TekMove/TekMove/actions/workflows/backend-lint.yml) | [![Back-end CI](https://github.com/TekMove/TekMove/actions/workflows/backend-lint.yml/badge.svg?branch=dev)](https://github.com/TekMove/TekMove/actions/workflows/backend-lint.yml) |
| **Build & Push Docker Images** | [![Build & Push images](https://github.com/TekMove/TekMove/actions/workflows/build-images.yml/badge.svg?branch=main)](https://github.com/TekMove/TekMove/actions/workflows/build-images.yml) | [![Build & Push images](https://github.com/TekMove/TekMove/actions/workflows/build-images.yml/badge.svg?branch=dev)](https://github.com/TekMove/TekMove/actions/workflows/build-images.yml) |
| **Deploy Public** | [![Deploy Public - Tekmove](https://github.com/TekMove/TekMove/actions/workflows/fov-deploy-public.yml/badge.svg?branch=main)](https://github.com/TekMove/TekMove/actions/workflows/fov-deploy-public.yml) | - |
| **Frontend CI** | [![Front-end CI](https://github.com/TekMove/TekMove/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/TekMove/TekMove/actions/workflows/frontend-ci.yml) | [![Front-end CI](https://github.com/TekMove/TekMove/actions/workflows/frontend-ci.yml/badge.svg?branch=dev)](https://github.com/TekMove/TekMove/actions/workflows/frontend-ci.yml) |
| **End-to-end tests** | [![End-to-end tests](https://github.com/TekMove/TekMove/actions/workflows/e2e.yml/badge.svg?branch=main)](https://github.com/TekMove/TekMove/actions/workflows/e2e.yml) | [![End-to-end tests](https://github.com/TekMove/TekMove/actions/workflows/e2e.yml/badge.svg?branch=dev)](https://github.com/TekMove/TekMove/actions/workflows/e2e.yml) |
| **Frontend Accessibility Check** | [![Frontend Accessibility Check](https://github.com/TekMove/TekMove/actions/workflows/frontend-accessibility.yml/badge.svg?branch=main)](https://github.com/TekMove/TekMove/actions/workflows/frontend-accessibility.yml) | - |
| **Codecov Coverage Report** | [![codecov](https://codecov.io/gh/TekMove/TekMove/branch/main/graph/badge.svg?token=T6L3ZQ2NZV)](https://codecov.io/gh/TekMove/TekMove) | [![codecov](https://codecov.io/gh/TekMove/TekMove/branch/dev/graph/badge.svg?token=T6L3ZQ2NZV)](https://codecov.io/gh/TekMove/TekMove) |

## Présentation

TekMove sépare l'interface web (**Next.js**), l'API REST (**Fastify**, **Prisma**, **Zod**), la base de données (**PostgreSQL**), la documentation (**mdBook**) et un reverse proxy (**Nginx**) exposé sur le port `80`.

* **Espace public** : page d'accueil, carte interactive et vue liste des universités partenaires, fiches détaillées, sources des données, aide/glossaire et déclaration d'accessibilité.
* **Espace étudiant** : consultation des destinations, sélection et ordonnancement des vœux (jusqu'à 5 vœux, verrouillés à la publication des résultats) et suivi détaillé du résultat d'affectation par tour.
* **Espace administration** : tableau de bord, ajout, modification et suppression des universités sans toucher au code, régénération déterministe des étudiants, gestion des critères et des configurations de règles versionnées, exécution tour par tour, comparaison et publication des simulations.

## Captures

![Accueil du site](docs/src/image-2.png)

![Carte des destinations](docs/src/image-1.png)

![Simulations Admin](docs/src/AdminDoc-Image-2.png)

## Prérequis

* **Git** et **Docker** (avec **Docker Compose**).
* Pour exécuter ou tester les services hors conteneurs : **Node.js** (version alignée sur le projet / `.nvmrc`) et **PostgreSQL**.
* Pour plus de détails sur l'environnement et les variables : [Documentation de déploiement](docs/src/DEPLOYMENT.md).

## Installation

1. Cloner le dépôt et se placer à la racine :

```bash
git clone git@github.com:TekMove/TekMove.git
cd TekMove
```

2. Créer et configurer le fichier d'environnement :

```bash
cp .env.example .env
```

> [!WARNING]
> Modifiez `.env` avec vos propres valeurs avant de démarrer (mots de passe, secrets comme `ADMIN_PASSWORD` et `STUDENT_PASSWORD_SECRET`). Ne conservez jamais les valeurs par défaut en production.

## Lancement

### Avec Docker Compose (recommandé)

Construire et démarrer l'ensemble de la stack (PostgreSQL, backend, frontend, mdBook et reverse proxy Nginx) :

```bash
docker compose up --build
```

Pour utiliser les images préconstruites publiées sur GHCR (après authentification sur `ghcr.io`) :

```bash
docker compose -f docker-compose.ci.yml up
```

Accès locaux une fois les services démarrés :

* **Application Web** : [http://localhost](http://localhost)
* **API Backend** : [http://localhost/api](http://localhost/api)
* **Swagger (OpenAPI)** : [http://localhost/docs](http://localhost/docs)
* **Documentation mdBook** : [http://localhost/mdbook](http://localhost/mdbook)

### Se connecter en administrateur

Rendez-vous sur `/login` et utilisez les identifiants administrateur définis dans `.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).

### Se connecter en tant qu'étudiant

Les mots de passe étudiants sont dérivés via `STUDENT_PASSWORD_SECRET` (ou aléatoires si non défini). Depuis le dossier `back-end` après avoir chargé `.env` :

```bash
set -a && source ../.env && set +a
cd back-end
npm run student:password -- student1@eccsys.com
```

## Tests

Objectif : au moins 95 % de couverture pour le front-end et le back-end. En dessous, la CI échoue et la pull request vers `dev` ou `main` est bloquée. Codecov suit l'évolution ([détails](docs/src/COVERAGE.md)).

### Backend

Dans le dossier `back-end` :

```bash
cd back-end
npm test
```

### Frontend

Dans le dossier `frontend` (tests unitaires/composants, couverture, lint et vérification des contrastes WCAG 2.2 AA) :

```bash
cd frontend
npm test
npm run test:coverage
npm run lint
npm run check:contrast
```

### Plateforme complète (bout en bout)

Dans le dossier `frontend`, avec Docker lancé. Une seule commande démarre la plateforme sur une base réservée aux tests, joue les scénarios dans un vrai navigateur, puis arrête tout :

```bash
npx playwright install chromium   # la première fois
npm run test:e2e
```

Détails : [README du front](frontend/README.md#tests-de-bout-en-bout).

## Documentation

Les sources Markdown sont dans `docs/src/` et publiées via **mdBook** :

* [Sommaire de la documentation](docs/src/SUMMARY.md)
* [Guide Utilisateur](docs/src/USER_GUIDE.md)
* [Guide Administrateur](docs/src/ADMIN_GUIDE.md)
* [Architecture](docs/src/ARCHITECTURE.md)
* [Déploiement](docs/src/DEPLOYMENT.md)
* [Contribuer](docs/src/CONTRIBUTING.md)
* [Roadmap](docs/src/ROADMAP.md)
* [Sources des données](docs/src/SOURCES.md)
* [CI/CD](docs/src/CICD.md)
* [Couverture de tests](docs/src/COVERAGE.md)
* [Décisions d'architecture (ADR)](docs/src/DECISIONS.md)
* [Audit d'accessibilité](docs/src/ACCESSIBILITY_AUDIT.md)
* [Guide d'accessibilité web](docs/src/ACCESSIBILITY_GUIDE.md)

## Usage de l'IA

Le projet a utilisé **Claude Code** et **Google Gemini** pour une partie du code, des tests, des données et de la documentation. Le détail, partie par partie, est dans la [déclaration d'usage de l'IA](docs/src/AI_DISCLOSURE.md).

## Instance publique

Le projet est automatiquement déployé sur un Proxmox self-hosted par un membre de l'équipe lors d'une fusion sur `main` :

* **Site** : [https://tekmove.lucasloustalot.com](https://tekmove.lucasloustalot.com)
* **API** : [https://tekmove.lucasloustalot.com/api/health](https://tekmove.lucasloustalot.com/api/health)
* **Swagger (Documentation OpenAPI)** : [https://tekmove.lucasloustalot.com/docs](https://tekmove.lucasloustalot.com/docs)
* **Documentation mdBook** : [https://tekmove.lucasloustalot.com/mdbook/](https://tekmove.lucasloustalot.com/mdbook/)

## Stack technique

* **Frontend** : Next.js · React · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI)
* **Backend** : Node.js · Fastify · TypeScript · Prisma · Zod
* **Déploiement & qualité** : Docker Compose · PostgreSQL 18 · mdBook · Nginx · GitHub Actions

## Contribuer

**Nouveau sur le projet ?** Commencez par une [`good first issue`](docs/src/CONTRIBUTING.md#première-contribution), une tâche courte pensée pour une première contribution.

Une branche par issue, une PR reliée à son issue (`Closes #N`) ciblant `dev`, commits au format Conventional Commits (`ADD:`, `UPDATE:`, `FIX:`, `RM:`, `DOC:`, `REFACT:`, `TEST:`, `MERGE:`).

Consultez [CONTRIBUTING.md](docs/src/CONTRIBUTING.md) et [CICD.md](docs/src/CICD.md) pour plus de détails.
