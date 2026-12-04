import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Tuile « Tâches à faire » de l'accueil, visible une fois les paramètres fermés. */
const todos = (page: Page) => page.locator('section.tile[aria-label="Tâches à faire"]');

async function openSubpage(page: Page, name: string) {
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  await page.getByRole("button", { name: "Apparence" }).click();
  await page.getByRole("button", { name: name }).click();
}

async function closeSettings(page: Page) {
  await page.getByRole("button", { name: "Fermer les paramètres" }).click();
}

const inkOf = (page: Page) =>
  todos(page).evaluate((el) => (el as HTMLElement).style.getPropertyValue("--color-text"));

test.describe("Texte lisible sur toute couleur", () => {
  test("une tuile claire reçoit un texte foncé", async ({ page }) => {
    await page.goto("/");
    await openSubpage(page, "Tuiles");
    await page.getByLabel("Couleur : Tâches à faire").first().fill("#ffe066");
    await closeSettings(page);
    await expect.poll(() => inkOf(page)).toBe("#101218");
  });

  test("une tuile sombre garde un texte clair", async ({ page }) => {
    await page.goto("/");
    await openSubpage(page, "Tuiles");
    await page.getByLabel("Couleur : Tâches à faire").first().fill("#1d3557");
    await closeSettings(page);
    await expect.poll(() => inkOf(page)).toBe("#f5f5f7");
  });

  test("une tuile sans couleur propre garde le texte du thème", async ({ page }) => {
    await page.goto("/");
    await expect.poll(() => inkOf(page)).toBe("");
  });

  test("un bouton de couleur claire reçoit un texte foncé", async ({ page }) => {
    await page.goto("/");
    await openSubpage(page, "Boutons");
    await page.getByLabel("Couleur des boutons : Application").fill("#ffe066");
    await expect(page.locator('.key[aria-pressed="true"]').first()).toHaveCSS(
      "color",
      "rgb(16, 18, 24)",
    );
    await closeSettings(page);
    await expect(page.locator(".key").first()).toHaveCSS("color", "rgb(16, 18, 24)");
  });

  test("aucun avertissement de contraste dans les sous-pages", async ({ page }) => {
    await page.goto("/");
    await openSubpage(page, "Tuiles");
    await expect(page.getByText("choisissez un fond", { exact: false })).toHaveCount(0);
    await page.getByRole("button", { name: "Boutons" }).click();
    await expect(page.getByText("choisissez un fond", { exact: false })).toHaveCount(0);
  });
});
