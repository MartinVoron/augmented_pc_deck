// Démarrage en encoche : l'interface ne doit pas donner à la fenêtre ancrée la taille
// du format choisi (Petit, Moyen, Grand). Sous Linux, une fenêtre que l'interface
// rend non redimensionnable ne peut plus devenir une encoche, et le bureau la
// repousse hors du bord : l'ancrage était refusé.

import type { Config } from "../src/lib/modules/settings";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { tauriCalls } from "./tauri-mock";

const docked: Config = defaultConfig();
docked.window.dock = "left";
docked.window.windowSize = "medium";

test.describe("Démarrage en encoche", () => {
  test.use({
    tauri: {
      settings_get: docked,
      dock_status: { edge: "left", expanded: false, refused: false },
    },
  });

  test("ne touche ni à la taille ni au redimensionnement de la fenêtre", async ({ page }) => {
    await page.goto("/");
    // L'encoche est affichée : l'état de l'ancrage est arrivé.
    await expect(page.locator(".dock")).toBeVisible();
    await page.waitForTimeout(300);

    expect(await tauriCalls(page, "plugin:window|set_size")).toHaveLength(0);
    expect(await tauriCalls(page, "plugin:window|set_resizable")).toHaveLength(0);
  });
});

test.describe("Démarrage en fenêtre normale", () => {
  test("applique toujours le format choisi", async ({ page }) => {
    await page.goto("/");
    await expect
      .poll(async () => (await tauriCalls(page, "plugin:window|set_size")).length)
      .toBe(1);
    await expect
      .poll(async () => (await tauriCalls(page, "plugin:window|set_resizable")).at(-1)?.args)
      .toMatchObject({ value: false });
  });
});
