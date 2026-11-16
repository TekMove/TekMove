# TekMove — Back-end

Node.js + TypeScript, Fastify, Prisma 7, PostgreSQL (Docker), validation Zod.

## Architecture

```
src/
├── server.ts       # crée l'app Fastify, plugins, error handler → enregistre routes/
├── routes/         # déclare les endpoints + schémas Zod → appelle controllers/
├── controllers/    # lit la requête, choisit le code HTTP → appelle services/
├── services/       # logique métier, seule couche qui utilise Prisma
├── schemas/        # schémas Zod (validation + types TS)
├── middlewares/    # hooks Fastify : authenticate, requireRole
├── config/         # env.ts (variables validées), session.ts (cookie de session)
├── lib/prisma.ts   # client Prisma (adapter pg)
├── utils/          # erreurs HTTP, error handler global, hachage des mots de passe
└── generated/      # client Prisma généré (ignoré par git)
```

## Démarrage en local (API hors Docker)

```bash
cp .env.example .env
npm install
docker compose up -d db      # lance seulement PostgreSQL
npm run db:migrate           # applique les migrations (et en crée une si le schéma a changé)
npm run dev                  # http://localhost:3000
```

## Tout dans Docker (DB + API)

```bash
cp .env.example .env
docker compose up --build -d
```

L'API applique les migrations (`prisma migrate deploy`) au démarrage du conteneur.

## Endpoints

Toutes les routes de l'API sont préfixées par `/api` (nginx transmet `/api/*` tel quel au back-end).

| Méthode | Route                | Accès     | Description                                  |
|---------|----------------------|-----------|----------------------------------------------|
| GET     | `/api/health`        | Public    | État de l'API et de la DB                    |
| POST    | `/api/auth/login`    | Public    | Connexion (email + mot de passe), pose le cookie de session |
| POST    | `/api/auth/logout`   | Public    | Révoque la session et efface le cookie       |
| GET     | `/api/auth/me`       | Connecté  | Utilisateur courant                          |
| GET     | `/api/me/profile`    | STUDENT   | Profil académique de l'étudiant connecté     |
| GET     | `/api/me/wishes`     | STUDENT   | Ses 5 vœux classés + `locked` (saisie close après publication) |
| PUT     | `/api/me/wishes`     | STUDENT   | Remplace ses 5 vœux (rangs 1 à 5 uniques, universités distinctes), 409 si verrouillés |
| GET     | `/api/me/assignment` | STUDENT   | Résultat publié (`NOT_PUBLISHED`, `ASSIGNED`, `UNASSIGNED`) + explication par vœu |
| POST    | `/api/me/push-tokens` | STUDENT  | Enregistre le jeton de notification du mobile (idempotent sur le token) |
| DELETE  | `/api/me/push-tokens/:id` | STUDENT | Supprime un de ses jetons                  |
| GET     | `/api/users`         | ADMIN     | Liste des utilisateurs                       |
| GET     | `/api/users/:id`     | ADMIN     | Détail d'un utilisateur                      |
| POST    | `/api/users`         | ADMIN     | Création                                     |
| PATCH   | `/api/users/:id`     | ADMIN     | Mise à jour                                  |
| DELETE  | `/api/users/:id`     | ADMIN     | Suppression                                  |
| GET     | `/api/algorithms`    | ADMIN     | Algorithmes d'affectation disponibles (Gale-Shapley, Boston) |
| POST    | `/api/assignment-runs` | ADMIN   | Lance une simulation (`algorithm`, `configurationId`, `seed`, `sourceRunId` pour le mode « et si ») |
| GET     | `/api/assignment-runs` | ADMIN   | Historique des simulations et leurs métriques |
| GET     | `/api/assignment-runs/comparison?left=&right=` | ADMIN | Compare deux simulations côte à côte |
| GET     | `/api/assignment-runs/:id` | ADMIN | Détail et métriques d'une simulation      |
| GET     | `/api/assignment-runs/:id/results` | ADMIN | Résultat de chaque étudiant (paginé, filtres `status`, `universityId`, `search`) |
| GET     | `/api/assignment-runs/:id/statistics` | ADMIN | Répartition des rangs, remplissage et demande par université |
| POST    | `/api/assignment-runs/:id/replay` | ADMIN | Rejoue la simulation depuis ses entrées figées et vérifie que le résultat est identique |
| POST    | `/api/assignment-runs/:id/publication` | ADMIN | Publie le résultat officiel (remplace la publication précédente, verrouille les vœux) |
| DELETE  | `/api/assignment-runs/:id/publication` | ADMIN | Annule la publication             |
| DELETE  | `/api/assignment-runs/:id` | ADMIN | Supprime une simulation (409 si publiée)  |
| GET     | `/api/statistics/wishes` | ADMIN   | Demande actuelle par université comparée aux places |
| GET     | `/docs`              | Public    | Swagger UI                                   |

## Documentation de l'API (Swagger)

La documentation interactive de l'API est générée automatiquement par Swagger à partir des schémas Zod des routes.

| URL                               | Contenu                                  |
|-----------------------------------|------------------------------------------|
| http://localhost:3000/docs        | Swagger UI : liste des endpoints, testables depuis le navigateur |
| http://localhost:3000/docs/json   | Spécification OpenAPI brute (JSON)       |

Pour tester les routes protégées : appeler `POST /api/auth/login` depuis Swagger, le cookie de session est ensuite envoyé automatiquement avec les requêtes suivantes.

## Authentification

- Mots de passe hachés en argon2id (`src/utils/password.ts`, réutilisable par le seed / générateur).
- Session stockée en base (table `sessions`) : seul le hash SHA-256 du token est conservé, le token lui-même voyage dans un cookie `session` (`HttpOnly`, `SameSite=Lax`, `Secure` en production, `Path=/api`), valable 24 h.
- `logout` supprime la session en base : le cookie devient inutilisable immédiatement.
- Les routes protégées utilisent les hooks `authenticate` et `requireRole(...)` de `src/middlewares/auth.middleware.ts`.

## Moteur d'affectation

Le code est dans `src/algorithms/` : il est pur (sans Prisma) et testé par `npm test`.

- **Score** : chaque critère de la configuration est ramené entre 0 et 1 grâce à son min et à son max (un booléen vaut 0 ou 1), multiplié par son poids, puis retranché si c'est une pénalité. Une valeur absente ne compte pas : un étudiant qui a passé l'IELTS n'a pas de TOEIC.
- **Seuils éliminatoires** : une valeur hors de `minThreshold` / `maxThreshold` rend l'étudiant inéligible partout.
- **Conditions d'accès d'une université** : GPA ≥ `minGpa` et niveau d'anglais suffisant. Si le test est le même, les scores sont comparés directement, sinon on compare les niveaux CECRL (grilles officielles ETS pour le TOEIC et IELTS).
- **Départage** : score décroissant, puis tirage au sort reproductible dérivé de la `seed` de la simulation.
- **Algorithmes** :
  - Gale-Shapley : acceptation différée, les étudiants proposent. Le résultat est stable.
  - Boston : acceptation immédiate tour par tour. Il donne plus de premiers vœux, mais peut laisser des paires bloquantes.
- **Rejeu** : chaque simulation enregistre ses entrées figées (étudiants, vœux, universités, règles), sa `seed` et des checksums. `POST /replay` recalcule à partir de ces entrées et compare les checksums. `inputChecksum` identifie le jeu de données : deux simulations qui ont le même `inputChecksum` ont tourné sur les mêmes étudiants.
- **Explication** : pour chaque étudiant et chaque vœu, on enregistre l'issue (`OBTAINED`, `NOT_OBTAINED`, `NOT_NEEDED`), les raisons et le score du dernier admis. L'étudiant les lit via `GET /api/me/assignment`.
- **Données de démo** : le seed crée la configuration « Configuration par défaut » et, si `ADMIN_EMAIL` et `ADMIN_PASSWORD` sont définis dans `.env`, un compte ADMIN.

## Scripts

| Script               | Rôle                                        |
|----------------------|---------------------------------------------|
| `npm run dev`        | Serveur en watch (tsx)                      |
| `npm run build`      | `prisma generate` + compilation dans `dist/` |
| `npm start`          | Lance `dist/server.js`                      |
| `npm run typecheck`  | Vérification TypeScript                     |
| `npm test`           | Tests du moteur d'affectation (`node:test`) |
| `npm run db:migrate` | `prisma migrate dev`                        |
| `npm run db:generate`| Régénère le client Prisma                   |
| `npm run db:studio`  | Prisma Studio                               |

## Ajouter une ressource

1. Ajouter le modèle dans `prisma/schema.prisma` puis `npm run db:migrate -- --name <nom>`
2. `src/schemas/<ressource>.schema.ts` — schémas Zod
3. `src/services/<ressource>.service.ts` — accès Prisma
4. `src/controllers/<ressource>.controller.ts` — appelle le service
5. `src/routes/<ressource>.routes.ts` — déclare les routes, puis l'enregistrer dans `src/routes/index.ts`
