# Couverture de tests

L'objectif est d'au moins **90 % de couverture**, pour le front-end comme pour le back-end. La couverture mesure la part du code exécutée par les tests.

## Objectifs

| Partie | Objectif | Mesuré le 15 décembre 2026 | Contrôle en CI |
|---|---|---|---|
| Front-end | 90 % | Lignes 99,9 %, branches 98,5 %, fonctions 98,7 % | Le job échoue sous 95 %, un seuil plus strict que l'objectif |
| Back-end | 90 % | Lignes 98,7 %, branches 91,6 %, fonctions 96,9 % | Suivi avec Codecov, sans seuil bloquant |

Le seuil du front-end est défini dans [`frontend/vitest.config.mts`](https://github.com/TekMove/TekMove/blob/main/frontend/vitest.config.mts). Les tests de bout en bout ne sont pas comptés.

## Codecov

[Codecov](https://codecov.io/gh/TekMove/TekMove) est installé sur le dépôt. La CI lui envoie la couverture à chaque pull request et à chaque push sur `dev` :

| Partie | Workflow | Rapport envoyé | Flag Codecov |
|---|---|---|---|
| Front-end | `frontend-ci.yml` | `frontend/coverage/lcov.info` | `frontend` |
| Back-end | `backend-lint.yml` | `back-end/lcov.info` | `backend` |

Les badges de couverture de `main` et de `dev` sont dans le [README du projet](https://github.com/TekMove/TekMove#ci-status).

## Mesurer la couverture en local

**Front-end**, dans `frontend/` :

```bash
npm run test:coverage
```

Le rapport détaillé s'ouvre avec `frontend/coverage/index.html`.

**Back-end**, dans `back-end/`, avec la base de données lancée :

```bash
# La première fois : base réservée aux tests, vidée à chaque lancement
docker compose exec db createdb -U tekmove tekmove_test

TEST_DATABASE_URL=postgresql://tekmove:tekmove@localhost:5432/tekmove_test npm run test:coverage
```

Sans `TEST_DATABASE_URL`, les tests de l'API ne sont pas lancés et la couverture affichée est plus basse.

## Si la couverture baisse

1. Repérer les lignes non couvertes dans le rapport local ou sur Codecov.
2. Ajouter un test qui vérifie un comportement, pas seulement un test qui exécute la ligne.
3. Ne pas baisser le seuil ni exclure un fichier pour faire passer la CI.
