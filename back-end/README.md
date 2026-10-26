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
├── config/env.ts   # variables d'environnement validées
├── lib/prisma.ts   # client Prisma (adapter pg)
├── utils/          # erreurs HTTP + error handler global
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

| Méthode | Route         | Description              |
|---------|---------------|--------------------------|
| GET     | `/health`     | État de l'API et de la DB |
| GET     | `/users`      | Liste des utilisateurs   |
| GET     | `/users/:id`  | Détail d'un utilisateur  |
| POST    | `/users`      | Création                 |
| PATCH   | `/users/:id`  | Mise à jour              |
| DELETE  | `/users/:id`  | Suppression              |
| GET     | `/docs`       | Swagger UI               |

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
