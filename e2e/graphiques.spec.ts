// Tuile « Graphiques système » : courbes en temps réel (processeur, mémoire, GPU, disque).
// Elle n'est pas dans la disposition par défaut : le test l'ajoute à la page d'accueil.

import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

function configWithGraphs() {
  const config = defaultConfig();
  const home = config.layout.pages.find((page) => page.home);
  home?.tiles.push({ id: "graphs-1", kind: "graphs", title: "Graphiques système", size: "2x2" });
  return config;
}

test.describe("Tuile Graphiques système", () => {
  test.use({ tauri: { settings_get: configWithGraphs() } });

  test("affiche la mémoire, le processeur, le GPU et le disque", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Graphiques système" });

    await expect(tile.getByText("Processeur", { exact: true })).toBeVisible();
    await expect(tile.getByText("Mémoire", { exact: true })).toBeVisible();
    await expect(tile.getByText("GPU", { exact: true })).toBeVisible();
    await expect(tile.getByText("Disque C:", { exact: true })).toBeVisible();
    await expect(tile.getByText("45 %")).toBeVisible();
  });

  test("garde toutes les courbes dans la tuile, sans défilement", async ({ page }) => {
    await page.goto("/");
    const graphs = page.getByRole("region", { name: "Graphiques système" }).locator(".graphs");

    const fits = await graphs.evaluate((el) => el.scrollHeight <= el.clientHeight + 1);
    expect(fits).toBe(true);
  });

  test("affiche seulement les mesures choisies en édition", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    const tile = page.getByRole("region", { name: "Graphiques système" });

    await tile.getByRole("button", { name: "Réglages de Graphiques système" }).click();
    await page
      .getByRole("dialog", { name: "Réglages de Graphiques système" })
      .getByRole("checkbox", { name: "Mémoire" })
      .uncheck();

    await expect
      .poll(async () => {
        const pages = (await savedConfig(page))?.layout.pages;
        return pages?.find((p) => p.home)?.tiles.find((t) => t.id === "graphs-1")?.metrics;
      })
      .toEqual(["cpu", "gpu", "disk"]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Terminé" }).click();
    const graphs = page.getByRole("region", { name: "Graphiques système" });
    await expect(graphs.getByText("Processeur", { exact: true })).toBeVisible();
    await expect(graphs.locator(".metric .label", { hasText: "Mémoire" })).toHaveCount(0);
  });
});
