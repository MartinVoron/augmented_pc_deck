import { expect, test } from "./fixtures";
import type { Locator } from "@playwright/test";

/** Vérifie qu'un élément est entièrement visible dans la zone de contenu de sa tuile. */
async function expectInsideTile(tile: Locator, element: Locator) {
  // Attendre la fin de l'arrivée en cascade : la tuile bouge tant qu'elle joue.
  await tile.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  );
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

test.describe("En-tête des tuiles", () => {
  test("aucune tuile n'a de titre ni de logo, sauf en mode édition", async ({ page }) => {
    await page.goto("/");
    const tiles = page.locator("section.tile");
    await expect(tiles.first()).toBeVisible();
    await expect(page.locator("section.tile > header")).toHaveCount(0);
    // Le nom reste annoncé aux lecteurs d'écran.
    await expect(page.getByRole("region", { name: "Minuteurs" })).toBeVisible();

    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    const count = await tiles.count();
    await expect(page.locator("section.tile > header")).toHaveCount(count);
    await expect(
      page.getByRole("region", { name: "Minuteurs" }).getByRole("heading", { name: "Minuteurs" }),
    ).toBeVisible();
  });
});
