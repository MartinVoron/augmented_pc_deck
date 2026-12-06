import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Profils de disposition", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await page.getByRole("button", { name: "Profils" }).click();
    await expect(page.getByRole("region", { name: "Profils" })).toBeVisible();
  });

  test("crée un profil copié du profil actif, et l'active", async ({ page }) => {
    await page.getByRole("textbox", { name: "Nom du nouveau profil" }).fill("Jeu");
    await page.getByRole("button", { name: "Créer" }).click();

    await expect.poll(async () => (await savedConfig(page))?.layout.profile?.name).toBe("Jeu");
    await expect(page.getByRole("textbox", { name: "Nom du profil" }).first()).toHaveValue("Jeu");

    await page.getByRole("button", { name: "Fermer les paramètres" }).click();
    await expect(page.getByRole("tab", { name: /Accueil/ })).toBeVisible();
  });

  test("revient à un profil enregistré, sans perdre ses pages", async ({ page }) => {
    await page.getByRole("textbox", { name: "Nom du nouveau profil" }).fill("Jeu");
    await page.getByRole("button", { name: "Créer" }).click();
    await expect.poll(async () => (await savedConfig(page))?.layout.profile?.name).toBe("Jeu");

    await page.getByRole("button", { name: "Activer" }).click();

    await expect
      .poll(async () => (await savedConfig(page))?.layout.profile?.name)
      .toBe("Principal");
    await expect
      .poll(async () => (await savedConfig(page))?.layout.pages.map((p) => p.name))
      .toEqual(["Accueil", "Travail", "Page notch"]);
  });

  test("ne supprime pas le dernier profil", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Supprimer" })).toBeDisabled();
  });
});
