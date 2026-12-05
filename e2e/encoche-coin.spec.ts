// Encoche dans un coin : le conteneur porte le coin, et le bureau la place dans ce coin.
// Les captures clair et sombre servent à valider le rendu avant d'ouvrir la PR.

import type { Config } from "../src/lib/modules/settings";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

for (const theme of ["light", "dark"] as const) {
  const docked: Config = defaultConfig();
  docked.window.dock = "top-right";

  test.describe(`Encoche en coin (${theme})`, () => {
    test.use({
      tauri: {
        settings_get: docked,
        dock_status: { edge: "top-right", expanded: false, refused: false },
      },
    });

    test("l'encoche reconnaît le coin haut-droit", async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const dock = page.locator(".dock");
      await expect(dock).toHaveAttribute("data-edge", "top-right");
      await expect(dock).toBeVisible();
      await page.screenshot({ path: `test-results/encoche-coin-${theme}.png`, scale: "device" });
    });
  });
}
