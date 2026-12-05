// Encoche dans un coin : le conteneur porte le coin, et le bureau la place dans ce coin.
// La fenêtre réelle est placée par le Rust : la capture la pose donc sur un bureau
// simulé de 1280 × 720, dans le coin haut-droit, pour montrer le résultat.

import type { Config } from "../src/lib/modules/settings";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

const DESKTOP = { light: "#e9e9ee", dark: "#1c1c22" } as const;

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

    test("l'encoche se place dans le coin haut-droit du bureau", async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const dock = page.locator(".dock");
      await expect(dock).toHaveAttribute("data-edge", "top-right");
      await expect(dock).toBeVisible();

      const shape = page.locator(".dock .notch").first();
      await expect(shape).toBeVisible();
      const box = await shape.boundingBox();
      const notch = await shape.screenshot({ omitBackground: true });
      const src = `data:image/png;base64,${notch.toString("base64")}`;
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.setContent(
        `<!doctype html><html><body style="margin:0;width:1280px;height:720px;position:relative;overflow:hidden;background:${DESKTOP[theme]}"><img src="${src}" style="position:absolute;top:0;right:0;width:${box?.width ?? 0}px;height:${box?.height ?? 0}px"></body></html>`,
      );
      await page.screenshot({ path: `/mnt/project-files/encoche-coin/encoche-coin-${theme}.png` });
    });
  });
}
