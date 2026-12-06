// Tuile « Réseau » : latence, débits de réception et d'émission.
// Elle n'est pas dans la disposition par défaut : le test l'ajoute à la page d'accueil.

import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

function configWithNetwork() {
  const config = defaultConfig();
  const home = config.layout.pages.find((page) => page.home);
  home?.tiles.push({ id: "network-1", kind: "network", title: "Réseau", size: "2x2" });
  return config;
}

test.describe("Tuile Réseau", () => {
  test.use({ tauri: { settings_get: configWithNetwork() } });

  test("affiche la latence et les deux débits", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Réseau" });

    await expect(tile.getByText("Latence", { exact: true })).toBeVisible();
    await expect(tile.getByText("23 ms")).toBeVisible();
    await expect(tile.getByText("Réception", { exact: true })).toBeVisible();
    await expect(tile.getByText("Émission", { exact: true })).toBeVisible();
    // Deux mesures des compteurs (fixes dans le faux moteur) donnent un débit nul.
    await expect(tile.getByText("0 o/s")).toHaveCount(2);
  });

  test("garde les courbes dans la tuile, sans défilement", async ({ page }) => {
    await page.goto("/");
    const network = page.getByRole("region", { name: "Réseau" }).locator(".network");

    const fits = await network.evaluate((el) => el.scrollHeight <= el.clientHeight + 1);
    expect(fits).toBe(true);
  });
});

test.describe("Tuile Réseau hors ligne", () => {
  test.use({
    tauri: {
      settings_get: configWithNetwork(),
      network_latency: null,
    },
  });

  test("affiche « Hors ligne » quand la connexion de test échoue", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Réseau" });

    await expect(tile.getByText("Hors ligne")).toBeVisible();
  });
});
