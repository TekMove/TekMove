# CI/CD : Validation et Déploiement Automatisé avec GitHub Actions

**Objectif :** Mettre en place un pipeline continu (CI/CD) utilisant les workflows GitHub Actions pour automatiser la validation (linting, tests, conformité) et le déploiement de la solution backend et frontend.

### Vérifications obligatoires avant fusion

Une pull request vers `dev` ou `main` **ne peut pas être fusionnée** tant que ces quatre vérifications n'ont pas réussi :

| Vérification | Workflow | Contenu |
| --- | --- | --- |
| `eslint` | `backend-lint.yml` | Lint du back-end |
| `test` | `backend-lint.yml` | Formatage, types, tests et build du back-end, **couverture d'au moins 95 %** |
| `check` | `frontend-ci.yml` | Lint, types, tests, contraste et build du front-end, **couverture d'au moins 95 %** |
| `e2e` | `e2e.yml` | Parcours de bout en bout |

Ce blocage est réglé sur GitHub, dans **Settings → Rules → Rulesets** (`dev-1` et `main-1`). Si un job est renommé, il faut aussi mettre à jour ces règles.

---

### 1. Validation du Backend (Backend Lint)
**Workflow :** `backend-lint.yml`

**Déclencheurs :** Pull Request et Push vers les branches `main` et `dev`.

**Objectif :** Assurer la qualité du code et la robustesse de l'API backend avant toute intégration.

**Processus :**
*   **Linting :** Exécution de la validation de syntaxe et des styles du code TypeScript/JavaScript en utilisant `eslint` dans le répertoire `back-end`.

*   **Tests Unitaires & Intégration :** Mise en place d'un service de base de données PostgreSQL pour les tests. Les étapes incluent l'installation des dépendances, la génération du client Prisma, le contrôle du formatage (`npm run format:check`), la vérification des types (`npm run typecheck`) et l'exécution des tests (`npm test`), puis la mesure de couverture (`npm run test:coverage`) : le job échoue si la couverture passe sous 95 %.

*   **Build :** Compilation de la solution backend pour générer les artefacts nécessaires.

---

### 2. Création et Validation des Images Docker (Build Images)
**Workflow :** `build-images.yml`

**Déclencheurs :** Push vers les branches `main`, `dev`, ou `upload-docker-images`.

**Objectif :** Créer des images Docker prêtes pour le déploiement du backend et du frontend.

**Processus :**
*   **Connexion Registry :** Authentification avec le GitHub Container Registry (GHCR).

*   **Build Backend :** Création d'une image Docker pour le backend, taguée avec le nom du commit (`ghcr.io/tekmove/tekmove-backend:${{ github.ref_name }}`).

*   **Build Frontend :** Création d'une image Docker pour le frontend, taguée de manière similaire (`ghcr.io/tekmove/tekmove-frontend:${{ github.ref_name }}`).

---

### 3. Déploiement Public Automatique (Deploy Public)
**Workflow :** `fov-deploy-public.yml`

**Déclencheurs :** Push exclusif vers la branche `main`.

**Objectif :** Déployer la version la plus récente et validée de la solution en environnement public (via un runner self-hosted).

**Processus :**
*   **Préparation :** Génération d'un fichier `.env` contenant les variables d'environnement nécessaires (secrets, configurations de la base de données, etc.).

*   **Arrêt/Nettoyage :** Arrêt de tout conteneur existant (`docker compose down`), nettoyage des images non utilisées (`docker system prune -f`), et suppression du répertoire de déploiement local pour repartir d'une base propre.

*   **Déploiement :** Copie du code et lancement du docker compose pour déployer la nouvelle version.

---

### 4. CI Frontend (Frontend CI)
**Workflow :** `frontend-ci.yml`

**Déclencheurs :** Pull Request et Push vers les branches `main` et `dev`.

**Objectif :** Automatiser l'ensemble des vérifications de qualité et de performance côté interface utilisateur.

**Processus :**
*   **Préparation :** Installation des dépendances Node.js en utilisant les versions spécifiées dans le fichier `.nvmrc`.
*   **Validation Qualité :**
    *   Exécution du linting (`npm run lint`).
    *   Vérification des types (`npm run typecheck`).
    *   Exécution des tests de la logique et des composants avec mesure de couverture (`npm run test:coverage`) : le job échoue si la couverture passe sous 95 %. Le rapport HTML est publié en artefact du pipeline (`frontend-coverage`).
*   **Vérification Stylistique :** Exécution de la vérification du contraste des couleurs selon les critères WCAG 2.2 AA (`npm run check:contrast`).
*   **Build :** Compilation du projet frontend pour générer les assets de production.

---

### 5. Tests de bout en bout (End-to-end tests)
**Workflow :** `e2e.yml`

**Déclencheurs :** Pull Request et Push vers les branches `main` et `dev`.

**Objectif :** Vérifier que le site, l'API et la base de données fonctionnent ensemble, en jouant les parcours de l'administration et des étudiants dans un vrai navigateur.

**Processus :**
*   **Préparation :** Installation des dépendances du front et de Chromium.
*   **Plateforme :** Playwright construit les images et démarre la plateforme complète avec `docker-compose.e2e.yml` (base en mémoire, aucun secret nécessaire), puis l'arrête à la fin.
*   **Parcours :** Ajout, modification et suppression d'une université ; affectation avec Gale-Shapley et Boston, du vœu de l'étudiant à son résultat. Les pages d'administration et de résultat ouvertes par ces parcours sont aussi analysées avec axe (WCAG 2.2 AA).
*   **En cas d'échec :** Un test est rejoué une fois. Les journaux de la plateforme s'affichent dans le job, et l'artefact `e2e-report` contient les captures d'écran et les traces.

Pour lancer ces tests en local, voir le [README du front](https://github.com/TekMove/TekMove/blob/main/frontend/README.md#tests-de-bout-en-bout).

---

### 6. Identification et Correction des Problèmes d'Accessibilité (Frontend Accessibility Check)
**Workflow :** `frontend-accessibility.yml`

**Déclencheurs :** Push vers la branche `main` et vers la branche `70-ci-check-accessibilité-wcag`.

**Objectif :** Intégrer une analyse automatisée de la conformité aux critères Web Accessibility Guidelines (WCAG) et notifier automatiquement les problèmes.

**Processus :**
*   **Préparation :** Mise en place de Docker pour garantir un environnement de test cohérent.
*   **Préparation Environnement :** Création d'un fichier `.env` contenant les configurations requises pour l'analyse.
*   **Déploiement de Test :** Lancement des services via `docker compose` pour accéder à l'application en cours de test.
*   **Analyse WCAG :** Exécution de l'action `github/accessibility-scanner`. Cette action analyse les URL spécifiées (pages clés comme `/`, `/destinations`, etc.) et ouvre automatiquement des issues liées aux problèmes identifiés, assurant ainsi une boucle de rétroaction rapide pour le développement.
*   **Suivi :** Les résultats du scanner sont repris, avec les tests manuels, dans l'[Audit d'accessibilité](./ACCESSIBILITY_AUDIT.md).
