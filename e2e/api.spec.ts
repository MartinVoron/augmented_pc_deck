import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("API personnalisée", () => {
  test.use({
    tauri: {
      api_fetch: ({ url }: { url: string }) =>
        url.includes("meteo") ? { main: { temp: 12.5 }, ville: "Caen" } : { erreur: true },
    },
  });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page
      .getByRole("combobox", { name: "Module de la nouvelle tuile" })
      .selectOption("API personnalisée");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page
      .getByRole("region", { name: "API personnalisée", exact: true })
      .getByRole("button", { name: "Réglages de API personnalisée" })
      .click();
    await page
      .getByRole("dialog", { name: "Réglages de API personnalisée", exact: true })
      .getByRole("button", { name: "API…" })
      .click();
  });

  test("refuse une adresse non https, puis affiche la donnée choisie", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "API personnalisée", exact: true });

    await dialog.getByRole("textbox", { name: "Adresse" }).fill("http://meteo.example/api");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialog).toContainText("L'adresse doit commencer par https://");

    await dialog.getByRole("textbox", { name: "Adresse" }).fill("https://meteo.example/api");
    await dialog.getByRole("textbox", { name: "Chemin" }).fill("main.temp");
    await dialog.getByRole("textbox", { name: "Libellé (facultatif)" }).fill("Température");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialog).toHaveCount(0);

    // En mode édition, le contenu des tuiles n'est pas monté : on recharge la page.
    await page.reload();
    const tile = page.getByRole("region", { name: "API personnalisée", exact: true });
    await expect(tile.getByText("Température")).toBeVisible();
    await expect(tile.getByText("12,5")).toBeVisible();
    await expect
      .poll(
        async () =>
          (await savedConfig(page))?.layout.pages[0].tiles.find((t) => t.kind === "api")?.apiPath,
      )
      .toBe("main.temp");
  });
});
