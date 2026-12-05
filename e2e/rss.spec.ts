import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

const RECENT = new Date(Date.now() - 5 * 60_000).toUTCString();

test.describe("Flux RSS", () => {
  test.use({
    tauri: {
      rss_fetch: ({ urls }: { urls: string[] }) =>
        urls.map((url) =>
          url.includes("en-panne")
            ? { url, title: "en-panne.example", items: [], error: "le site répond 500" }
            : {
                url,
                title: "Le Journal",
                error: null,
                items: [
                  { title: "Article récent", link: "https://journal.example/1", published: RECENT },
                  {
                    title: "Article plus ancien",
                    link: "https://journal.example/0",
                    published: null,
                  },
                ],
              },
        ),
    },
  });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page
      .getByRole("combobox", { name: "Module de la nouvelle tuile" })
      .selectOption("Flux RSS");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page
      .getByRole("region", { name: "Flux RSS", exact: true })
      .getByRole("button", { name: "Réglages de Flux RSS" })
      .click();
    await page
      .getByRole("dialog", { name: "Réglages de Flux RSS", exact: true })
      .getByRole("button", { name: "Flux…" })
      .click();
  });

  test("refuse une adresse non https, puis affiche les flux et leurs erreurs", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "Flux RSS", exact: true });
    const addresses = dialog.getByRole("textbox", { name: "Adresses des flux" });

    await addresses.fill("https://journal.example/rss\nhttp://refuse.example/rss");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialog).toContainText("Adresses refusées");

    await addresses.fill("https://journal.example/rss\nhttps://en-panne.example/rss");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialog).toHaveCount(0);

    // En mode édition, le contenu des tuiles n'est pas monté : on recharge la page.
    await page.reload();
    const tile = page.getByRole("region", { name: "Flux RSS", exact: true });
    await expect(tile.getByText("Article récent")).toBeVisible();
    await expect(tile.getByText("le site répond 500")).toBeVisible();
    await expect
      .poll(
        async () =>
          (await savedConfig(page))?.layout.pages[0].tiles.find((t) => t.kind === "rss")?.feeds,
      )
      .toEqual(["https://journal.example/rss", "https://en-panne.example/rss"]);
  });
});
