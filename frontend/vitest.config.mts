import { fileURLToPath } from "node:url"

import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

/*
 * Tests du front : logique (src/lib) et composants (React Testing Library, jsdom).
 * - `npm test` : tous les tests, une fois.
 * - `npm run test:coverage` : idem, avec le rapport de couverture (échoue sous 95 %).
 * - Un seul fichier : `npx vitest run src/components/admin/__tests__/rules-list.test.tsx`
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // Fuseau fixe : les dates affichées (Intl.DateTimeFormat) ne dépendent pas de la machine
    env: { TZ: "UTC" },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        // Fichiers de types uniquement : rien à exécuter
        "src/lib/types.ts",
        "src/lib/admin-types.ts",
      ],
      reporter: ["text-summary", "text", "html", "lcov"],
      thresholds: {
        statements: 95,
        branches: 95,
        functions: 95,
        lines: 95,
      },
    },
  },
})
