import { svelte } from "@sveltejs/vite-plugin-svelte";
import { svelteTesting } from "@testing-library/svelte/vite";
import { defineConfig } from "vitest/config";

// Tests de l'interface : fichiers `*.test.ts` à côté du code testé.
export default defineConfig({
  plugins: [svelte(), svelteTesting()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.svelte.ts"],
    setupFiles: ["src/test-setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      // Seuils juste sous la couverture actuelle : un recul fait échouer la CI.
      // Les branches restent à 83 % en attendant la suite de l'issue #434 (objectif 90 %).
      thresholds: {
        lines: 90,
        statements: 90,
        functions: 90,
        branches: 83,
      },
    },
  },
});
