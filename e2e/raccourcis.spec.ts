import { expect, test } from "./fixtures";
import { savedConfig, tauriCalls } from "./tauri-mock";

test.describe("Fenêtre des raccourcis", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page
      .getByRole("region", { name: "Raccourcis" })
      .getByRole("button", { name: "Réglages de Raccourcis" })
      .click();
    await page
      .getByRole("dialog", { name: "Réglages de Raccourcis" })
      .getByRole("button", { name: "Raccourcis…" })
      .click();
  });

  async function shortcutNames(page: Parameters<typeof savedConfig>[0]) {
    const tiles = (await savedConfig(page))?.layout.pages[0].tiles;
    return tiles?.find((t) => t.id === "launcher-1")?.shortcuts?.map((s) => s.name);
  }

  test("ajoute un raccourci vers une adresse, puis le lance", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: /Raccourcis de/ });

    await dialog.getByRole("button", { name: "Ajouter un raccourci" }).click();
    await dialog.getByRole("textbox", { name: /^Cible/ }).fill("https://www.example.com/");
    await expect(dialog.getByRole("textbox", { name: "Nom", exact: true })).toHaveValue(
      "example.com",
    );
    await dialog.getByRole("textbox", { name: "Nom", exact: true }).fill("Exemple");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();

    await expect(dialog.getByRole("listitem")).toHaveCount(3);
    await expect.poll(() => shortcutNames(page)).toEqual(["VS Code", "Documents", "Exemple"]);

    // Hors du mode édition, la nouvelle touche ouvre l'adresse.
    await page.reload();
    await page.getByRole("button", { name: "Exemple" }).click();
    await expect
      .poll(async () => (await tauriCalls(page, "launcher_launch")).map((c) => c.args))
      .toEqual([{ target: "https://www.example.com/", args: "" }]);
  });

  test("modifie, réordonne et supprime des raccourcis", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: /Raccourcis de/ });

    await dialog.getByRole("button", { name: "Modifier VS Code" }).click();
    await dialog.getByRole("textbox", { name: "Nom", exact: true }).fill("Code");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect.poll(() => shortcutNames(page)).toEqual(["Code", "Documents"]);

    await dialog.getByRole("button", { name: "Monter Documents" }).click();
    await expect.poll(() => shortcutNames(page)).toEqual(["Documents", "Code"]);

    await dialog.getByRole("button", { name: "Supprimer Code" }).click();
    await expect.poll(() => shortcutNames(page)).toEqual(["Documents"]);
  });

  test("n'enregistre rien quand on annule", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: /Raccourcis de/ });

    await dialog.getByRole("button", { name: "Ajouter un raccourci" }).click();
    await dialog.getByRole("textbox", { name: /^Cible/ }).fill("C:\\Jeux\\jeu.exe");
    await dialog.getByRole("button", { name: "Annuler" }).click();
    await dialog.getByRole("button", { name: "Fermer" }).click();

    await expect(dialog).toHaveCount(0);
    expect(await savedConfig(page)).toBeUndefined();
  });
});
