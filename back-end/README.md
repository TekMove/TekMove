# TekMove — Back-end

Node.js + TypeScript, Fastify, Prisma 7, PostgreSQL (Docker), validation Zod.

## Architecture

```
src/
├── server.ts       # démarre l'API : charge les données de démo si la base est vide, puis écoute
├── app.ts          # crée l'app Fastify (plugins, sécurité, Swagger, error handler) → routes/
├── routes/         # déclare les endpoints + schémas Zod → appelle controllers/
├── controllers/    # lit la requête, choisit le code HTTP → appelle services/
├── services/       # logique métier, seule couche qui utilise Prisma
├── schemas/        # schémas Zod (validation + types TS)
├── algorithms/     # moteur d'affectation pur : score, éligibilité, Gale-Shapley, Boston
├── middlewares/    # hooks Fastify : authenticate, requireRole, protectRoutes
├── config/         # env.ts (variables validées), session.ts (cookie de session)
├── lib/            # client Prisma (adapter pg), client APNs
├── utils/          # erreurs HTTP, générateur d'étudiants, hachage des mots de passe
├── scripts/        # commandes : rechargement des données de démo, mot de passe d'un étudiant
├── tests/          # tests d'API (les tests unitaires sont à côté du code : *.test.ts)
└── generated/      # client Prisma généré (ignoré par git)
```

## Démarrage en local (API hors Docker)

```bash
cp .env.example .env         # puis renseigner ADMIN_PASSWORD et STUDENT_PASSWORD_SECRET
npm install
docker compose up -d db      # lance seulement PostgreSQL
npm run db:migrate           # applique les migrations (et en crée une si le schéma a changé)
npm run dev                  # http://localhost:3000
```

## Tout dans Docker (DB + API)

```bash
cp .env.example .env         # à la racine du dépôt, puis renseigner ADMIN_PASSWORD et STUDENT_PASSWORD_SECRET
docker compose up --build -d
```

L'API applique les migrations (`prisma migrate deploy`) au démarrage du conteneur. Le site passe par nginx (http://localhost) ; l'API et PostgreSQL ne sont exposés que sur la machine locale (http://localhost:3000 et le port 5432).

## Données de démo

Au premier démarrage sur une base vide, l'API charge les 100 destinations (`universities.json`), génère les étudiants, crée la « Configuration par défaut » et le compte ADMIN. Aux démarrages suivants, rien n'est rechargé : les comptes, les universités (avec les ajouts et modifications faits depuis l'administration), les vœux et les simulations sont conservés.

| Variable                        | Défaut     | Rôle                                                  |
| ------------------------------- | ---------- | ----------------------------------------------------- |
| `SEED`                          | `42`       | Graine du générateur : même graine, mêmes étudiants   |
| `STUDENT_COUNT`                 | `1000`     | Nombre d'étudiants générés                            |
| `SCENARIO`                      | `BASELINE` | Scénario de tension (voir ci-dessous)                 |
| `STUDENT_PASSWORD_SECRET`       | vide       | Secret dont dérive le mot de passe de chaque étudiant |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | vide       | Compte ADMIN, créé au démarrage s'il n'existe pas     |

Pour tout effacer et recharger (par exemple avec un autre scénario) :

```bash
SCENARIO=LOW_ENGLISH npm run db:seed                      # en local
docker compose exec backend node dist/scripts/seed.js     # dans Docker (variables du .env racine)
```

Scénarios disponibles :

| Scénario         | Effet                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| `BASELINE`       | Cohorte de référence                                                                            |
| `OVERSUBSCRIBED` | Destinations surdemandées : l'attrait des destinations d'Amérique du Nord est multiplié par six |
| `LOW_ENGLISH`    | Cohorte faible en anglais : scores TOEIC et IELTS 12 % plus bas                                 |
| `LOW_GPA`        | Cohorte faible académiquement : GPA 10 % plus bas                                               |

Le générateur (`src/utils/students-generator.ts`) est pur et reproductible. Le GPA, le TOEIC et l'IELTS suivent des lois normales bornées ; 25 % des étudiants passent l'IELTS, les autres le TOEIC. Chaque étudiant classe 5 destinations distinctes, en privilégiant celles dont il remplit les conditions d'accès et celles qui sont populaires dans la cohorte.

Les étudiants s'appellent `student1@eccsys.com` à `student1000@eccsys.com`. Leur mot de passe dérive de `STUDENT_PASSWORD_SECRET` et de leur email, donc il n'est écrit nulle part dans le dépôt :

```bash
npm run student:password -- student1@eccsys.com                                          # en local
docker compose exec backend node dist/scripts/student-password.js student1@eccsys.com    # dans Docker
```

Sans `STUDENT_PASSWORD_SECRET`, les mots de passe sont aléatoires : l'ADMIN doit en définir un avec `PATCH /api/users/:id` avant qu'un étudiant puisse se connecter.

## Endpoints

Toutes les routes de l'API sont préfixées par `/api` (nginx transmet `/api/*` tel quel au back-end).

| Méthode | Route                                          | Accès    | Description                                                                                                                                                                                                                                                                                                                            |
| ------- | ---------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET     | `/api/health`                                  | Public   | État de l'API et de la DB                                                                                                                                                                                                                                                                                                              |
| POST    | `/api/auth/login`                              | Public   | Connexion (email + mot de passe), pose le cookie de session ; 10 tentatives par minute et par IP                                                                                                                                                                                                                                       |
| POST    | `/api/auth/logout`                             | Public   | Révoque la session et efface le cookie                                                                                                                                                                                                                                                                                                 |
| GET     | `/api/auth/me`                                 | Connecté | Utilisateur courant                                                                                                                                                                                                                                                                                                                    |
| GET     | `/api/universities`                            | Public   | Catalogue, filtrable : `continent`, `country`, `language`, `maxEnglishTier`, `maxMonthlyCost`, `minRequiredGpa`, `maxRequiredGpa`, `search`                                                                                                                                                                                            |
| GET     | `/api/universities/:id`                        | Public   | Fiche d'une destination, avec photos, modules et sources                                                                                                                                                                                                                                                                               |
| POST    | `/api/universities`                            | ADMIN    | Ajoute une destination : champs essentiels obligatoires, `totalMonthlyCost` calculé, photos sous licence libre en `https`, toujours avec leur page source, leur auteur et leur licence (jamais d'un moteur de recherche ni du site d'une université, règle non vérifiée par l'API) ; 409 si le nom (ou un nom très proche) existe déjà |
| PATCH   | `/api/universities/:id`                        | ADMIN    | Modifie les champs envoyés (`null` vide un champ facultatif), mêmes contrôles                                                                                                                                                                                                                                                          |
| GET     | `/api/universities/:id/deletion-impact`        | ADMIN    | Ce que la suppression entraînerait : simulation publiée qui l'utilise, nombre de simulations non publiées et de vœux concernés                                                                                                                                                                                                         |
| DELETE  | `/api/universities/:id`                        | ADMIN    | Supprime une destination avec les simulations non publiées qui l'utilisent et les vœux qui la citent (vœux suivants renumérotés) ; 409 si la simulation publiée l'utilise                                                                                                                                                              |
| GET     | `/api/me/profile`                              | STUDENT  | Profil de l'étudiant connecté : vœux et valeurs de critères                                                                                                                                                                                                                                                                            |
| GET     | `/api/me/wishes`                               | STUDENT  | Ses 5 vœux classés + `locked` (saisie close après publication)                                                                                                                                                                                                                                                                         |
| PUT     | `/api/me/wishes`                               | STUDENT  | Remplace ses 5 vœux (rangs 1 à 5 uniques, universités distinctes), 409 si verrouillés                                                                                                                                                                                                                                                  |
| GET     | `/api/me/assignment`                           | STUDENT  | Résultat publié (`NOT_PUBLISHED`, `ASSIGNED`, `UNASSIGNED`) + explication par vœu                                                                                                                                                                                                                                                      |
| POST    | `/api/me/push-tokens`                          | STUDENT  | Enregistre le jeton de notification de l'appareil (idempotent sur le token)                                                                                                                                                                                                                                                            |
| DELETE  | `/api/me/push-tokens/:id`                      | STUDENT  | Supprime un de ses jetons                                                                                                                                                                                                                                                                                                              |
| GET     | `/api/users`                                   | ADMIN    | Liste des comptes                                                                                                                                                                                                                                                                                                                      |
| GET     | `/api/users/:id`                               | ADMIN    | Détail d'un compte                                                                                                                                                                                                                                                                                                                     |
| GET     | `/api/users/:id/student`                       | ADMIN    | Profil étudiant rattaché à un compte                                                                                                                                                                                                                                                                                                   |
| POST    | `/api/users`                                   | ADMIN    | Crée un compte (un compte STUDENT reçoit toujours un profil)                                                                                                                                                                                                                                                                           |
| PATCH   | `/api/users/:id`                               | ADMIN    | Modifie un compte ; changer le mot de passe ferme ses sessions (409 si on retire son rôle au dernier ADMIN)                                                                                                                                                                                                                            |
| DELETE  | `/api/users/:id`                               | ADMIN    | Supprime un compte et ses données (409 pour le dernier ADMIN)                                                                                                                                                                                                                                                                          |
| GET     | `/api/student/:studentId`                      | ADMIN    | Profil d'un étudiant : compte, vœux, valeurs de critères                                                                                                                                                                                                                                                                               |
| GET     | `/api/student/:studentId/values`               | ADMIN    | Valeurs de critères d'un étudiant                                                                                                                                                                                                                                                                                                      |
| PUT     | `/api/student/:studentId/values`               | ADMIN    | Définit la valeur d'un critère (contrôlée selon le type et les bornes)                                                                                                                                                                                                                                                                 |
| POST    | `/api/student/:studentId/values/batch`         | ADMIN    | Définit plusieurs valeurs pour un étudiant                                                                                                                                                                                                                                                                                             |
| DELETE  | `/api/student/:studentId/values/:criterionId`  | ADMIN    | Supprime une valeur                                                                                                                                                                                                                                                                                                                    |
| GET     | `/api/criteria`                                | ADMIN    | Liste des critères                                                                                                                                                                                                                                                                                                                     |
| GET     | `/api/criteria/:id`                            | ADMIN    | Détail d'un critère                                                                                                                                                                                                                                                                                                                    |
| POST    | `/api/criteria`                                | ADMIN    | Ajoute un critère (409 si le nom existe déjà)                                                                                                                                                                                                                                                                                          |
| PATCH   | `/api/criteria/:id`                            | ADMIN    | Modifie un critère (nom, bornes, activation)                                                                                                                                                                                                                                                                                           |
| DELETE  | `/api/criteria/:id`                            | ADMIN    | Supprime un critère (409 s'il est natif ou utilisé par une configuration)                                                                                                                                                                                                                                                              |
| GET     | `/api/criteria/:id/values`                     | ADMIN    | Valeurs de ce critère pour tous les étudiants                                                                                                                                                                                                                                                                                          |
| PUT     | `/api/criteria/:id/values`                     | ADMIN    | Saisit en masse la valeur de ce critère pour plusieurs étudiants                                                                                                                                                                                                                                                                       |
| GET     | `/api/rules`                                   | ADMIN    | Configurations de règles, dernière version de chacune (`?includeHistorical=true` pour toutes)                                                                                                                                                                                                                                          |
| GET     | `/api/rules/:id`                               | ADMIN    | Détail d'une version                                                                                                                                                                                                                                                                                                                   |
| GET     | `/api/rules/:id/versions`                      | ADMIN    | Historique des versions d'une configuration                                                                                                                                                                                                                                                                                            |
| POST    | `/api/rules`                                   | ADMIN    | Crée une configuration (version 1)                                                                                                                                                                                                                                                                                                     |
| PATCH   | `/api/rules/:id`                               | ADMIN    | Crée la version suivante (nouvel `id`), l'ancienne est conservée                                                                                                                                                                                                                                                                       |
| DELETE  | `/api/rules/:id`                               | ADMIN    | Supprime une version (409 si des simulations l'utilisent)                                                                                                                                                                                                                                                                              |
| GET     | `/api/algorithms`                              | ADMIN    | Algorithmes d'affectation disponibles (Gale-Shapley, Boston)                                                                                                                                                                                                                                                                           |
| POST    | `/api/assignment-runs`                         | ADMIN    | Lance une simulation (`algorithm`, `configurationId`, `seed`, `sourceRunId` pour le mode « et si ») et joue son tour 1, sur les vœux des étudiants                                                                                                                                                                                     |
| POST    | `/api/assignment-runs/:id/rounds`              | ADMIN    | Joue le tour suivant, annoncé par `nextRound` ; les affectations des tours précédents ne changent pas (409 s'il ne reste aucun tour)                                                                                                                                                                                                   |
| GET     | `/api/assignment-runs`                         | ADMIN    | Historique des simulations et leurs métriques                                                                                                                                                                                                                                                                                          |
| GET     | `/api/assignment-runs/comparison?left=&right=` | ADMIN    | Compare deux simulations côte à côte                                                                                                                                                                                                                                                                                                   |
| GET     | `/api/assignment-runs/:id`                     | ADMIN    | Détail et métriques d'une simulation, avec le résumé de chaque tour joué (`rounds`) et le prochain tour à lancer (`nextRound`, `null` quand la simulation est terminée)                                                                                                                                                                |
| GET     | `/api/assignment-runs/:id/results`             | ADMIN    | Résultat de chaque étudiant, avec son tour d'affectation (paginé, filtres `status`, `round`, `universityId`, `search`)                                                                                                                                                                                                                 |
| GET     | `/api/assignment-runs/:id/statistics`          | ADMIN    | Remplissage et demande par université                                                                                                                                                                                                                                                                                                  |
| POST    | `/api/assignment-runs/:id/replay`              | ADMIN    | Rejoue la simulation depuis ses entrées figées et vérifie que le résultat est identique                                                                                                                                                                                                                                                |
| POST    | `/api/assignment-runs/:id/publication`         | ADMIN    | Publie le résultat officiel (remplace la publication précédente, verrouille les vœux, notifie les étudiants) ; 409 tant qu'il reste des tours à lancer                                                                                                                                                                                 |
| DELETE  | `/api/assignment-runs/:id/publication`         | ADMIN    | Annule la publication                                                                                                                                                                                                                                                                                                                  |
| DELETE  | `/api/assignment-runs/:id`                     | ADMIN    | Supprime une simulation (409 si publiée)                                                                                                                                                                                                                                                                                               |
| GET     | `/api/statistics/wishes`                       | ADMIN    | Demande actuelle par université comparée aux places                                                                                                                                                                                                                                                                                    |
| GET     | `/docs`                                        | Public   | Swagger UI                                                                                                                                                                                                                                                                                                                             |

`maxEnglishTier` garde les destinations dont l'exigence d'anglais ne dépasse pas un palier, commun aux deux tests : 1 = IELTS 5,5 / TOEIC 700, 2 = 6,0 / 750, 3 = 6,5 / 800, 4 = 7,0 / 850, 5 = 7,5 / 900.

## Documentation de l'API (Swagger)

La documentation interactive de l'API est générée automatiquement par Swagger à partir des schémas Zod des routes : résumé de chaque route, schémas, exemple pour chaque corps de requête, codes de réponse (succès et erreurs possibles), routes protégées par le cookie de session.

| URL                             | Contenu                                                          |
| ------------------------------- | ---------------------------------------------------------------- |
| http://localhost:3000/docs      | Swagger UI : liste des endpoints, testables depuis le navigateur |
| http://localhost:3000/docs/json | Spécification OpenAPI brute (JSON)                               |

Pour tester les routes protégées : appeler `POST /api/auth/login` depuis Swagger, le cookie de session est ensuite envoyé automatiquement avec les requêtes suivantes.

## Authentification et sécurité

- Mots de passe hachés en argon2id (`src/utils/password.ts`).
- Session stockée en base (table `sessions`) : seul le hash SHA-256 du token est conservé, le token lui-même voyage dans un cookie `session` (`HttpOnly`, `SameSite=Lax`, `Path=/api`), valable 24 h. Le cookie est marqué `Secure` dès que la requête arrive en HTTPS, directement ou derrière un proxy de confiance (`TRUST_PROXY`) qui transmet `X-Forwarded-Proto: https` ; en HTTP (développement, stack Docker locale) il ne l'est pas, sinon Safari et l'application iOS ne le renverraient pas. En production, l'API doit être servie en HTTPS.
- `logout` supprime la session en base : le cookie devient inutilisable immédiatement.
- Les routes protégées utilisent `protectRoutes(app, 'ADMIN')` ou les hooks `authenticate` et `requireRole(...)` de `src/middlewares/auth.middleware.ts`.
- `POST /api/auth/login` est limité à `LOGIN_RATE_LIMIT_MAX` tentatives par minute et par adresse IP (429 au-delà). Derrière nginx, `TRUST_PROXY=true` fait utiliser l'adresse que nginx ajoute à `X-Forwarded-For` : un client ne peut pas contourner la limite en forgeant cet en-tête.
- `@fastify/helmet` ajoute les en-têtes de sécurité (CSP, `X-Frame-Options`, `X-Content-Type-Options`, HSTS).

## Moteur de règles et d'affectation

Le code est dans `src/algorithms/` : il est pur (sans Prisma) et testé par `npm test`.

- **Critères** : GPA, IELTS et TOEIC sont des critères natifs (`nativeKey`), utilisés pour les conditions d'accès des universités. Ils peuvent être renommés ou désactivés, mais pas supprimés. L'administration ajoute les autres critères par l'API, sans modifier le code.
- **Score** : chaque critère pondéré est ramené entre 0 et 1 grâce à son min et à son max (un booléen vaut 0 ou 1), multiplié par son poids, puis retranché si c'est une pénalité. Une valeur absente ne compte pas : un étudiant qui a passé l'IELTS n'a pas de TOEIC.
- **Seuils éliminatoires** : une valeur hors de `minThreshold` / `maxThreshold` rend l'étudiant inéligible partout.
- **Bonus** : des points ajoutés au score quand la valeur d'un critère atteint un seuil (`GTE`) ou reste sous un seuil (`LTE`). Pour un critère booléen, le seuil est 1.
- **Départage** : à score égal, les critères de `tieBreakers` sont comparés dans l'ordre (`DESC` : la plus grande valeur gagne, `ASC` : la plus petite). S'il reste une égalité, un tirage au sort reproductible, dérivé de la `seed` de la simulation, décide.
- **Versions** : une configuration n'est jamais modifiée en place. `PATCH /api/rules/:id` crée la version suivante, avec un nouvel `id` ; l'ancienne devient `isHistorical` et reste utilisable pour une simulation ou une comparaison.
- **Conditions d'accès d'une université** : GPA ≥ `minGpa` et niveau d'anglais suffisant. Si le test est le même, les scores sont comparés directement, sinon on compare les niveaux CECRL (grilles officielles ETS pour le TOEIC et IELTS).
- **Algorithmes** :
  - Gale-Shapley : acceptation différée, les étudiants proposent. Le résultat est stable.
  - Boston : acceptation immédiate, un rang de vœu après l'autre. Il donne plus de premiers vœux, mais peut laisser des paires bloquantes.
- **Tours successifs** (`rounds.ts`) : l'ADMIN lance les tours un par un. Créer une simulation joue le tour 1, puis `POST /api/assignment-runs/:id/rounds` joue le suivant, jusqu'à ce que `nextRound` vaille `null`. Les tours précédents sont recalculés à l'identique depuis les entrées figées : une affectation obtenue ne change plus. Tour 1 : les vœux des étudiants. Tours suivants : jusqu'à 5 nouveaux vœux par étudiant sans place, tirés avec la `seed` parmi les universités qui ont encore des places et dont il remplit les conditions, puis le même algorithme. Puis les étudiants restants (`REMAINING_SEATS`), et tout à la fin ceux éliminés par un seuil de règle (`ELIMINATED_STUDENTS`), reçoivent du meilleur score au plus faible la place libre aux conditions les plus proches de leur profil. Une fois tous les tours joués, et avec au moins autant de places que d'étudiants, chaque étudiant est affecté, quel que soit l'algorithme. Le détail est dans la documentation (Architecture, « Tours successifs » et « Comportement des algorithmes »).
- **Rejeu** : chaque simulation enregistre ses entrées figées (étudiants, vœux, universités, règles), sa `seed` et des checksums. `POST /replay` recalcule à partir de ces entrées et compare les checksums. `inputChecksum` identifie le jeu de données : deux simulations qui ont le même `inputChecksum` ont tourné sur les mêmes étudiants.
- **Explication** : pour chaque étudiant et chaque vœu, on enregistre le tour, l'issue (`OBTAINED`, `NOT_OBTAINED`, `NOT_NEEDED`), les raisons et le score du dernier admis. L'étudiant les lit via `GET /api/me/assignment`, qui donne aussi le tour (`round`) et le type (`kind`) de son affectation.

## Notifications push (iOS)

À la publication d'un résultat, l'API envoie une notification APNs à tous les appareils iOS enregistrés par les étudiants (`POST /api/me/push-tokens`). L'envoi est désactivé tant que `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID` et `APNS_PRIVATE_KEY` ne sont pas renseignés ; la clé `.p8` vient du compte Apple Developer. Les jetons qu'Apple déclare désinscrits (réponse 410) sont supprimés.

Contenu envoyé :

```json
{
  "aps": {
    "alert": {
      "title": "Résultats disponibles",
      "body": "Ton affectation est publiée. Ouvre l'application pour la consulter."
    },
    "sound": "default"
  },
  "type": "ASSIGNMENT_PUBLISHED"
}
```

Sans compte Apple Developer, la même notification se simule sur le simulateur iOS : enregistrer ce JSON dans `payload.json`, puis `xcrun simctl push booted <bundle-id> payload.json`.

## Tests

```bash
npm test
```

Cette commande lance les tests unitaires (moteur de règles, algorithmes, stabilité, générateur, client APNs) et, si `TEST_DATABASE_URL` est définie, les tests d'API (authentification, permissions, catalogue, vœux, règles, simulations). Les tests d'API vident leur base à chaque lancement : elle doit être réservée aux tests et son nom doit contenir « test ».

```bash
docker compose exec db createdb -U tekmove tekmove_test
TEST_DATABASE_URL=postgresql://tekmove:tekmove@localhost:5432/tekmove_test npm test
```

Un seul fichier : `node --import tsx --test src/algorithms/scoring.test.ts`.

## Scripts

| Script                                | Rôle                                                           |
| ------------------------------------- | -------------------------------------------------------------- |
| `npm run dev`                         | Serveur en watch (tsx)                                         |
| `npm run build`                       | `prisma generate` + compilation dans `dist/` (sans les tests)  |
| `npm start`                           | Lance `dist/server.js`                                         |
| `npm run typecheck`                   | Vérification TypeScript                                        |
| `npm run lint`                        | ESLint                                                         |
| `npm run format:check`                | Vérifie le formatage Prettier (`npm run format` pour corriger) |
| `npm test`                            | Tests unitaires et tests d'API                                 |
| `npm run test:coverage`               | Mêmes tests avec la couverture ; échoue sous 95 %              |
| `npm run db:migrate`                  | `prisma migrate dev`                                           |
| `npm run db:generate`                 | Régénère le client Prisma                                      |
| `npm run db:studio`                   | Prisma Studio                                                  |
| `npm run db:seed`                     | Efface les données et recharge le jeu de démo                  |
| `npm run student:password -- <email>` | Affiche le mot de passe d'un étudiant généré                   |

## Ajouter une ressource

1. Ajouter le modèle dans `prisma/schema.prisma` puis `npm run db:migrate -- --name <nom>`
2. `src/schemas/<ressource>.schema.ts` — schémas Zod
3. `src/services/<ressource>.service.ts` — accès Prisma
4. `src/controllers/<ressource>.controller.ts` — appelle le service
5. `src/routes/<ressource>.routes.ts` — déclare les routes, puis l'enregistrer dans `src/routes/index.ts`
