import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Position et taille d'un élément affiché. */
async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("élément invisible");
  return found;
}

test.describe("Rail des pages", () => {
  for (const theme of ["glass", "dark", "light"]) {
    test(`thème ${theme} : les ronds de fenêtre restent pleins au survol`, async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);

      for (const name of ["Réduire", "Agrandir", /Fermer/]) {
        const dot = page.getByRole("button", { name });
        await dot.hover();
        // Aucun symbole (croix, moins, plus) n'apparaît dans le rond.
        await expect(dot.locator("*")).toHaveCount(0);
        await expect(dot).toHaveText("");
      }
    });
  }

  test("fenêtre normale : rail à gauche, boutons de fenêtre en haut à droite", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 760 });
    await page.goto("/");

    const rail = await box(page.getByRole("navigation", { name: "Pages" }));
    const tiles = await box(page.getByRole("region", { name: "Horloge" }));
    const close = await box(page.getByRole("button", { name: /Fermer/ }));
    const minimize = await box(page.getByRole("button", { name: "Réduire" }));

    // Le rail est à gauche des tuiles, sur presque toute la hauteur.
    expect(rail.x).toBeLessThan(24);
    expect(rail.x + rail.width).toBeLessThanOrEqual(tiles.x);
    expect(rail.height).toBeGreaterThan(600);
    // Les ronds sont en haut à droite, le rouge dans le coin, et le rail ne les touche pas.
    expect(close.y).toBeLessThan(24);
    expect(close.x + close.width).toBeGreaterThan(1200 - 32);
    expect(minimize.x).toBeLessThan(close.x);
    expect(rail.y).toBeGreaterThan(close.y + close.height);
  });

  test("les boutons du rail gardent leurs actions", async ({ page }) => {
    await page.goto("/");
    const rail = page.getByRole("navigation", { name: "Pages" });

    await rail.getByRole("tab", { name: "Travail" }).click();
    await expect(rail.getByRole("tab", { name: "Travail" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("ArrowUp");
    await expect(rail.getByRole("tab", { name: "Accueil" })).toBeFocused();

    await rail.getByRole("button", { name: "Modifier la disposition" }).click();
    await expect(rail.getByRole("button", { name: "Terminé" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(rail.getByRole("button", { name: "Nouvelle page" })).toBeVisible();
    await expect(page.getByRole("toolbar", { name: "Page Accueil" })).toBeVisible();
    await rail.getByRole("button", { name: "Terminé" }).click();

    await rail.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await expect(page.getByRole("heading", { name: "Paramètres", level: 1 })).toBeVisible();
  });
});

for (const edge of ["top", "bottom", "left", "right"] as const) {
  test.describe(`Encoche ${edge}`, () => {
    test.use({ tauri: { dock_status: { edge, expanded: true } } });

    test("le rail est collé au bord de l'encoche", async ({ page }) => {
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.goto("/");

      const nav = page.getByRole("navigation", { name: "Pages" });
      await expect(nav).toHaveAttribute("data-edge", edge);
      await expect(page.getByRole("button", { name: /Détacher/ })).toBeVisible();
      // Le ressort de l'encoche s'arrête avant de mesurer.
      await page.waitForTimeout(800);
      const rail = await box(nav);
      const tiles = await box(page.getByRole("region", { name: "Horloge" }));

      if (edge === "top") expect(rail.y + rail.height).toBeLessThanOrEqual(tiles.y);
      if (edge === "bottom") expect(rail.y).toBeGreaterThanOrEqual(tiles.y + tiles.height);
      if (edge === "left") expect(rail.x + rail.width).toBeLessThanOrEqual(tiles.x);
      if (edge === "right") expect(rail.x).toBeGreaterThanOrEqual(tiles.x + tiles.width);
    });
  });
}
