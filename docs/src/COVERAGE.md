# Couverture de tests

L'objectif est d'au moins **95 % de couverture**, pour le front-end comme pour le back-end. La couverture mesure la part du code exécutée par les tests.

## Objectifs

| Partie | Objectif | Mesuré en décembre 2026 | Contrôle en CI |
|---|---|---|---|
| Front-end | 95 % | Lignes 99,9 %, branches 98,5 %, fonctions 98,7 % | Bloque la PR sous 95 % |
| Back-end | 95 % | Lignes 99,8 %, branches 96,3 %, fonctions 99,6 % | Bloque la PR sous 95 % |

Le seuil s'applique séparément aux lignes, aux branches et aux fonctions (et aux instructions pour le front-end). Il est défini dans :

- **Front-end** : `thresholds` dans [`frontend/vitest.config.mts`](https://github.com/TekMove/TekMove/blob/main/frontend/vitest.config.mts) ;
- **Back-end** : les options `--test-coverage-lines`, `--test-coverage-branches` et `--test-coverage-functions` du script `test:coverage`, dans [`back-end/package.json`](https://github.com/TekMove/TekMove/blob/main/back-end/package.json).

Les tests de bout en bout ne sont pas comptés. Pour le back-end, les fichiers de test et le client Prisma généré sont exclus, et les fichiers qu'aucun test ne charge (`server.ts`, `scripts/`) n'apparaissent pas dans le rapport.

## Blocage des pull requests

Sous 95 %, au front-end comme au back-end, **la pull request ne peut pas être fusionnée**, ni dans `dev` ni dans `main` : le job de tests échoue, et les règles de ces deux branches exigent qu'il réussisse. La liste des vérifications exigées est dans [CI/CD](./CICD.md#vérifications-obligatoires-avant-fusion).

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

Sans `TEST_DATABASE_URL`, la plupart des tests de l'API ne sont pas lancés : la couverture passe sous 95 % et la commande échoue.

## Si la couverture baisse

1. Repérer les lignes non couvertes dans le rapport local ou sur Codecov.
2. Ajouter un test qui vérifie un comportement, pas seulement un test qui exécute la ligne.
3. Ne pas baisser le seuil ni exclure un fichier pour faire passer la CI.
