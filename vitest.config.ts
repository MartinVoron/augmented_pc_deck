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
      thresholds: {
        lines: 77,
        statements: 73,
        functions: 70,
        branches: 68,
      },
    },
  },
});
