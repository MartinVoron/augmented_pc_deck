import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Gestion des pages", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
  });

  test("renomme une page", async ({ page }) => {
    await page.getByRole("button", { name: "Renommer la page Accueil" }).click();
    await page.getByRole("textbox", { name: "Nom de la page" }).fill("Maison");
    await page.getByRole("button", { name: "Valider le nom" }).click();

    await expect(page.getByRole("tab", { name: /Maison/ })).toBeVisible();
    await expect
      .poll(async () => (await savedConfig(page))?.layout.pages.map((p) => p.name))
      .toEqual(["Maison", "Travail", "Page notch"]);
  });

  test("annule un renommage avec Échap", async ({ page }) => {
    await page.getByRole("button", { name: "Renommer la page Accueil" }).click();
    const name = page.getByRole("textbox", { name: "Nom de la page" });
    await name.fill("Brouillon");
    await name.press("Escape");

    await expect(page.getByRole("tab", { name: /Accueil/ })).toBeVisible();
    expect(await savedConfig(page)).toBeUndefined();
  });

  test("déplace une page dans le rail", async ({ page }) => {
    await page.getByRole("tab", { name: /Travail/ }).click();
    await page
      .getByRole("button", { name: /^Déplacer la page Travail (vers le haut|à gauche)$/ })
      .click();

    await expect
      .poll(async () => (await savedConfig(page))?.layout.pages.map((p) => p.name))
      .toEqual(["Travail", "Accueil", "Page notch"]);
  });

  test("supprime une page après confirmation", async ({ page }) => {
    await page.getByRole("tab", { name: /Travail/ }).click();
    await page.getByRole("button", { name: "Supprimer la page Travail" }).click();
    await page
      .getByRole("toolbar", { name: "Page Travail" })
      .getByRole("button", { name: "Supprimer", exact: true })
      .click();

    await expect(page.getByRole("tab", { name: /Travail/ })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /Accueil/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect
      .poll(async () => (await savedConfig(page))?.layout.pages.map((p) => p.name))
      .toEqual(["Accueil", "Page notch"]);
  });
});
