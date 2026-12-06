import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Cours", () => {
  test.use({
    tauri: {
      bourse_quotes: ({ symbols }: { symbols: string[] }) =>
        symbols.map((symbol) =>
          symbol === "XXXX"
            ? {
                symbol,
                name: "",
                price: null,
                changePercent: null,
                currency: "",
                error: "le symbole XXXX est introuvable",
              }
            : {
                symbol,
                name: "",
                price: 231.12,
                changePercent: -0.4,
                currency: "USD",
                error: null,
              },
        ),
    },
  });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page.getByRole("combobox", { name: "Module de la nouvelle tuile" }).selectOption("Cours");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page
      .getByRole("region", { name: "Cours", exact: true })
      .getByRole("button", { name: "Réglages de Cours" })
      .click();
    await page
      .getByRole("dialog", { name: "Réglages de Cours", exact: true })
      .getByRole("button", { name: "Symboles…" })
      .click();
  });

  test("refuse un symbole mal formé, puis affiche les cours et les erreurs", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "Cours suivis", exact: true });
    const symbols = dialog.getByRole("textbox", { name: "Symboles suivis" });

    await symbols.fill("AAPL\nA B");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialog).toContainText("Symboles refusés");

    await symbols.fill("AAPL\nBTC-USD\nXXXX");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialog).toHaveCount(0);

    // En mode édition, le contenu des tuiles n'est pas monté : on recharge la page.
    await page.reload();
    const tile = page.getByRole("region", { name: "Cours", exact: true });
    await expect(tile.getByText("BTC-USD")).toBeVisible();
    await expect(tile.getByText("−0,40 %").first()).toBeVisible();
    await expect(tile.getByText("Indisponible")).toBeVisible();
    await expect
      .poll(
        async () =>
          (await savedConfig(page))?.layout.pages[0].tiles.find((t) => t.kind === "bourse")
            ?.symbols,
      )
      .toEqual(["AAPL", "BTC-USD", "XXXX"]);
  });
});
