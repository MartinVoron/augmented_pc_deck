import { defineConfig, devices } from "@playwright/test";

// Visuels de la documentation (README, docs/presentation.md) : `npm run visuels`.
// Même interface et même faux moteur Tauri que les tests e2e, mais rien n'est vérifié :
// le script range les captures dans docs/images/ et la vidéo dans docs/video/.
export default defineConfig({
  testDir: ".",
  testMatch: "visuels.spec.ts",
  workers: 1,
  timeout: 120_000,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:1420",
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "off",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:1420",
    reuseExistingServer: true,
  },
});
