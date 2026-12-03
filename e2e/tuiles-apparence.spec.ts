import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

/** Tuile « Tâches à faire » de l'accueil, visible une fois les paramètres fermés. */
const todos = (page: Page) => page.locator('section.tile[aria-label="Tâches à faire"]');

async function openTiles(page: Page) {
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  await page.getByRole("button", { name: "Apparence" }).click();
  await page.getByRole("button", { name: "Tuiles" }).click();
}

async function closeSettings(page: Page) {
  await page.getByRole("button", { name: "Fermer les paramètres" }).click();
}

/** Couleur propre enregistrée de la tuile « Tâches à faire ». */
async function todosColor(page: Page) {
  const config = await savedConfig(page);
  return config?.layout.pages.flatMap((p) => p.tiles).find((t) => t.id === "todos-1")?.color;
}

test.describe("Apparence : sous-page Tuiles", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await openTiles(page);
  });

  test("colore une tuile, puis la remet par défaut", async ({ page }) => {
    await page.getByLabel("Couleur : Tâches à faire").first().fill("#ff0000");
    await expect.poll(() => todosColor(page)).toBe("#ff0000");

    await closeSettings(page);
    await expect
      .poll(() => todos(page).evaluate((el) => el.style.getPropertyValue("--tile-fill")))
      .toBe("#ff0000");

    await openTiles(page);
    await page
      .locator(".row", { has: page.getByLabel("Couleur : Tâches à faire") })
      .getByRole("button", { name: "Défaut" })
      .click();
    await expect.poll(() => todosColor(page)).toBeUndefined();

    await closeSettings(page);
    await expect
      .poll(() => todos(page).evaluate((el) => el.style.getPropertyValue("--tile-fill")))
      .toBe("");
  });

  test("règle la transparence et le style des tuiles de l'application", async ({ page }) => {
    const opacity = page.getByLabel("Opacité des tuiles");
    await opacity.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.tiles?.opacity)
      .toBe(90);

    await page.getByRole("button", { name: "À plat" }).first().click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.tiles?.app)
      .toBe("flat");

    await closeSettings(page);
    await expect.poll(() => todos(page).getAttribute("data-style")).toBe("flat");
  });

  test("réinitialise la sous-page", async ({ page }) => {
    await page.getByLabel("Couleur : Tâches à faire").first().fill("#00ff00");
    await page.getByRole("button", { name: "En relief" }).first().click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.tiles?.app)
      .toBe("relief");

    await page.getByRole("button", { name: "Réinitialiser" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.tiles)
      .toBeUndefined();
    await expect.poll(() => todosColor(page)).toBeUndefined();
  });
});
