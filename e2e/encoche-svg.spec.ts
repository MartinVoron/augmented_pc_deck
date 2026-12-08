// Encoche en SVG : le fond noir est un tracé vectoriel, le même que le contour.

import type { Config } from "../src/lib/modules/settings";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

for (const theme of ["light", "dark"] as const) {
  const docked: Config = defaultConfig();
  docked.window.dock = "top";

  test.describe(`Encoche en SVG (${theme})`, () => {
    test.use({
      tauri: {
        settings_get: docked,
        dock_status: { edge: "top", expanded: false, refused: false },
      },
    });

    test("le fond de l'encoche est un SVG au même tracé que son contour", async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const body = page.locator(".dock .body").first();
      await expect(body).toBeVisible();

      // Le ressort anime la taille : on attend que le tracé se stabilise, puis on compare.
      const path = body.locator("svg.shape path");
      await expect(body.locator("svg.shape")).toHaveCount(1);
      await expect
        .poll(
          async () => (await path.getAttribute("d")) === (await body.getAttribute("data-outline")),
        )
        .toBe(true);
      // Le fond est bien rempli (noir par défaut) et le tracé a une surface.
      await expect(path).toHaveCSS("fill", "rgb(0, 0, 0)");
      const box = await path.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThan(0);
      expect(box?.height ?? 0).toBeGreaterThan(0);
    });
  });
}
