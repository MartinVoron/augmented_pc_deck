// Encoche de coin : le bouton et son contenu restent cliquables (pas dans le creux
// de l'encoche en L), et le panneau ouvert reste collé au coin et visible.

import type { Config } from "../src/lib/modules/settings";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;

for (const corner of CORNERS) {
  const docked: Config = defaultConfig();
  docked.window.dock = corner;

  test.describe(`Encoche de coin ${corner}`, () => {
    test.use({
      viewport: { width: 1280, height: 720 },
      tauri: {
        settings_get: docked,
        dock_status: { edge: corner, expanded: false, refused: false },
      },
    });

    test("le contenu replié est cliquable, le creux non", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".dock")).toHaveAttribute("data-edge", corner);
      const activity = await page.locator(".dock .notch > .activity").boundingBox();
      expect(activity).not.toBeNull();
      const hit = await page.evaluate(
        ({ x, y }) => {
          const el = document.elementFromPoint(x, y);
          return el?.closest(".notch") !== null;
        },
        { x: activity!.x + activity!.width / 2, y: activity!.y + activity!.height / 2 },
      );
      expect(hit).toBe(true);
      const hollow = await page.evaluate(() => {
        const island = document.querySelector(".island")!.getBoundingClientRect();
        const el = document.elementFromPoint(island.x + 80, island.y + 80);
        return el?.closest(".notch") !== null;
      });
      expect(hollow).toBe(false);
    });
  });
}

test.describe("Encoche de coin ouverte", () => {
  const docked: Config = defaultConfig();
  docked.window.dock = "top-left";

  test.use({
    viewport: { width: 1280, height: 720 },
    tauri: {
      settings_get: docked,
      dock_status: { edge: "top-left", expanded: true, refused: false },
    },
  });

  test("le panneau ouvert est visible et reste collé au coin", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".dock")).toHaveAttribute("data-expanded", "true");
    const notch = await page.locator(".dock .notch").boundingBox();
    expect(notch!.x).toBeLessThanOrEqual(1);
    expect(notch!.y).toBeLessThanOrEqual(1);
    const panel = await page.locator(".dock .panel").boundingBox();
    expect(panel).not.toBeNull();
    const hit = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest(".panel") !== null,
      { x: panel!.x + panel!.width / 2, y: panel!.y + panel!.height / 2 },
    );
    expect(hit).toBe(true);
  });
});
