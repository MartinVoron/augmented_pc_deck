import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout : l'interface Svelte tourne dans Chromium (comme WebView2 sous
// Windows), servie par Vite, avec un faux moteur Tauri (voir e2e/tauri-mock.ts).
// La fenêtre native (encoche, ancrage, barre de titre de Windows) n'est pas testée ici.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:1420",
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:1420",
    reuseExistingServer: !process.env.CI,
  },
});
