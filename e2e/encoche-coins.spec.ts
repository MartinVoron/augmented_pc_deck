// Encoche dans les quatre coins : collée au coin, forme concave (arc creusé dans le fond).
// Vérifie la position et la forme par le test de frappe (`elementFromPoint` respecte le clip-path),
// puis fait une capture par coin et par thème pour la relecture.

import type { Config } from "../src/lib/modules/settings";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { mkdirSync } from "node:fs";

const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
const THEMES = ["light", "dark"] as const;
const OUT = process.env.ENCOCHE_CAPTURES ?? "test-results/encoche-coins";

for (const corner of CORNERS) {
  for (const theme of THEMES) {
    const docked: Config = defaultConfig();
    docked.window.dock = corner;

    test.describe(`Encoche ${corner} (${theme})`, () => {
      test.use({
        viewport: { width: 1280, height: 720 },
        deviceScaleFactor: 2,
        tauri: {
          settings_get: docked,
          dock_status: { edge: corner, expanded: false, refused: false },
        },
      });

      test("collée au coin, arc concave, capture", async ({ page }) => {
        await page.goto("/");
        await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
        await expect(page.locator(".dock")).toHaveAttribute("data-edge", corner);
        const island = await page.locator(".island").boundingBox();
        expect(island).not.toBeNull();
        const { x, y, width: W, height: H } = island!;

        // Position : l'encoche touche les deux bords du coin.
        const left = corner.includes("left");
        const top = corner.startsWith("top");
        expect(Math.abs(left ? x : 1280 - (x + W))).toBeLessThanOrEqual(1);
        expect(Math.abs(top ? y : 720 - (y + H))).toBeLessThanOrEqual(1);

        // Forme : près du coin, c'est l'encoche ; au milieu de la boîte, le fond (arc concave).
        const hit = (fx: number, fy: number) =>
          page.evaluate(
            ([px, py]) => {
              const el = document.elementFromPoint(px, py);
              return !!el?.closest(".body");
            },
            [left ? x + fx * W : x + (1 - fx) * W, top ? y + fy * H : y + (1 - fy) * H],
          );
        expect(await hit(0.1, 0.1)).toBe(true);
        expect(await hit(0.5, 0.5)).toBe(false);

        mkdirSync(OUT, { recursive: true });
        // Bureau simulé autour de l'encoche, pour que le noir se voie sur les deux thèmes.
        await page.evaluate(() => {
          const bg = "linear-gradient(135deg, #3d6fa3, #8fb3d9)";
          document.documentElement.style.background = bg;
          document.body.style.background = bg;
          document.querySelectorAll<HTMLElement>("#app, main, .app, .shell").forEach((el) => {
            el.style.background = "transparent";
          });
        });
        const clip = { x: left ? 0 : 1280 - 480, y: top ? 0 : 720 - 240, width: 480, height: 240 };
        await page.screenshot({ path: `${OUT}/${corner}-${theme}.png`, clip });
      });
    });
  }
}
