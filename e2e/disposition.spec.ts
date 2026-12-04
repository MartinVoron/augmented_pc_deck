import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Disposition des tuiles", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
  });

  test("ajoute une tuile Horloge à la page", async ({ page }) => {
    await page
      .getByRole("combobox", { name: "Module de la nouvelle tuile" })
      .selectOption("Horloge");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();

    await expect(page.getByRole("region", { name: "Horloge" })).toHaveCount(2);
    await expect.poll(async () => (await savedConfig(page))?.layout.pages[0].tiles.length).toBe(11);
  });

  test("supprime une tuile", async ({ page }) => {
    await page.getByRole("button", { name: "Supprimer Gmail" }).click();

    await expect(page.getByRole("region", { name: "Gmail" })).toHaveCount(0);
    await expect
      .poll(async () => (await savedConfig(page))?.layout.pages[0].tiles.map((t) => t.kind))
      .not.toContain("gmail");
  });

  test("change la taille d'une tuile", async ({ page }) => {
    await page
      .getByRole("region", { name: "Claude" })
      .getByRole("button", { name: "Réglages de Claude" })
      .click();
    await page
      .getByRole("dialog", { name: "Réglages de Claude" })
      .getByRole("combobox", { name: "Taille de Claude" })
      .selectOption("2x2");

    await expect
      .poll(async () => {
        const tiles = (await savedConfig(page))?.layout.pages[0].tiles;
        return tiles?.find((t) => t.id === "claude-1")?.size;
      })
      .toBe("8x8");
  });

  test("crée une nouvelle page", async ({ page }) => {
    await page.getByRole("button", { name: "Nouvelle page" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Nom de la page" }).fill("Loisirs");
    await dialog.getByRole("button", { name: "Créer la page" }).click();

    await expect(page.getByRole("tab", { name: /Loisirs/ })).toBeVisible();
    await expect
      .poll(async () => (await savedConfig(page))?.layout.pages.map((p) => p.name))
      .toEqual(["Accueil", "Travail", "Loisirs", "Page notch"]);
  });

  test("ne permet pas de supprimer l'écran d'accueil", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Supprimer la page Accueil" })).toBeDisabled();
  });
});
