import { fileURLToPath } from "node:url"

import { defineConfig } from "vitest/config"

// Tests unitaires de la logique du front (fichiers *.test.ts dans src) : `npm test`
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
})
