FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# Dépendances complètes pour le build
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# Génération du client Prisma + compilation TypeScript
FROM deps AS build
COPY . .
# URL factice : prisma.config.ts l'exige, mais `prisma generate` ne se connecte pas à la DB
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npm run build

# Image finale : dépendances de prod + code compilé
FROM base AS runtime
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copie des artéfacts indispensables
COPY --from=build /app/src/generated ./src/generated
COPY --from=build /app/dist ./dist
COPY prisma ./prisma
COPY prisma.config.ts ./
COPY universities.json ./universities.json

USER node
EXPOSE 3000

CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/server.js"]
