import { expect, test } from "./fixtures";
import type { Locator } from "@playwright/test";

/** Vérifie qu'un élément est entièrement visible dans la zone de contenu de sa tuile. */
async function expectInsideTile(tile: Locator, element: Locator) {
  const content = await tile.locator(".content").boundingBox();
  const box = await element.boundingBox();
  expect(content).not.toBeNull();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(content!.y);
  expect(box!.y + box!.height).toBeLessThanOrEqual(content!.y + content!.height);
  expect(box!.x + box!.width).toBeLessThanOrEqual(content!.x + content!.width);
}

test.describe("Tuiles qui doivent tenir dans leur case", () => {
  for (const width of [1024, 1280, 1920]) {
    test(`le bouton « Voir les processus » reste visible à ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const tile = page.getByRole("region", { name: "Processeur et mémoire" });
      await expect(tile.getByRole("meter", { name: "Processeur" })).toBeVisible();

      await expectInsideTile(tile, tile.getByRole("button", { name: "Voir les processus" }));
    });
  }

  test("en 1×1, les onglets des minuteurs tiennent en icônes", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Minuteurs" });
    const tabs = tile.getByRole("tablist", { name: "Mode des minuteurs" });

    for (const name of ["Minuteurs", "Chrono", "Pomodoro"]) {
      const tab = tabs.getByRole("tab", { name });
      await expect(tab).toBeVisible();
      await expect(tab.locator(".tab-label")).toHaveCSS("position", "absolute");
      await expectInsideTile(tile, tab);
    }

    await tabs.getByRole("tab", { name: "Pomodoro" }).click();
    await expect(tile.getByRole("timer", { name: "Temps restant du Pomodoro" })).toBeVisible();
  });
});
