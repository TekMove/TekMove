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
| GET     | `/api/users`         | ADMIN     | Liste des utilisateurs                       |
| GET     | `/api/users/:id`     | ADMIN     | Détail d'un utilisateur                      |
| POST    | `/api/users`         | ADMIN     | Création                                     |
| PATCH   | `/api/users/:id`     | ADMIN     | Mise à jour                                  |
| DELETE  | `/api/users/:id`     | ADMIN     | Suppression                                  |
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

## Scripts

| Script               | Rôle                                        |
|----------------------|---------------------------------------------|
| `npm run dev`        | Serveur en watch (tsx)                      |
| `npm run build`      | `prisma generate` + compilation dans `dist/` |
| `npm start`          | Lance `dist/server.js`                      |
| `npm run typecheck`  | Vérification TypeScript                     |
| `npm run db:migrate` | `prisma migrate dev`                        |
| `npm run db:generate`| Régénère le client Prisma                   |
| `npm run db:studio`  | Prisma Studio                               |

## Ajouter une ressource

1. Ajouter le modèle dans `prisma/schema.prisma` puis `npm run db:migrate -- --name <nom>`
2. `src/schemas/<ressource>.schema.ts` — schémas Zod
3. `src/services/<ressource>.service.ts` — accès Prisma
4. `src/controllers/<ressource>.controller.ts` — appelle le service
5. `src/routes/<ressource>.routes.ts` — déclare les routes, puis l'enregistrer dans `src/routes/index.ts`
