import { defineConfig, devices } from "@playwright/test"

import { BASE_URL } from "./e2e/support"

/*
 * Tests de bout en bout : un vrai navigateur sur la plateforme complète (nginx, site, API, PostgreSQL).
 * - `npm run test:e2e` démarre cette plateforme avec Docker (docker-compose.e2e.yml), puis lance les tests.
 * - Un seul fichier : `npm run test:e2e -- e2e/universites.spec.ts`
 * La base est en mémoire et réservée aux tests : celle de développement n'est jamais touchée.
 */
export default defineConfig({
  testDir: "./e2e",
  // La publication d'une simulation agit sur toute la plateforme : un test à la fois
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "connexion", testMatch: "auth.setup.ts" },
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["connexion"] },
  ],
  webServer: {
    command: "docker compose -f ../docker-compose.yml -f ../docker-compose.e2e.yml up --build",
    url: `${BASE_URL}/api/health`,
    // Premier lancement : le temps de construire les images
    timeout: 15 * 60_000,
    reuseExistingServer: !process.env.CI,
    gracefulShutdown: { signal: "SIGTERM", timeout: 60_000 },
  },
})
