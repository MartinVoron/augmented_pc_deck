import { expect, test } from "./fixtures";
import { savedConfig, tauriCalls } from "./tauri-mock";

const BAYEUX = { name: "Bayeux", latitude: 49.27, longitude: -0.7, detail: "Normandie, France" };

test.describe("Ville de la météo", () => {
  test.use({ tauri: { weather_search: ({ name }) => (/bay/i.test(name) ? [BAYEUX] : []) } });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page
      .getByRole("region", { name: "Météo" })
      .getByRole("button", { name: "Réglages de Météo" })
      .click();
    await page
      .getByRole("dialog", { name: "Réglages de Météo" })
      .getByRole("button", { name: "Ville…" })
      .click();
  });

  test("cherche une ville et l'enregistre pour la tuile", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "Ville de la météo" });

    await dialog.getByRole("textbox", { name: "Nom de la ville" }).fill("Bayeux");
    await dialog.getByRole("button", { name: "Rechercher" }).click();
    await dialog.getByRole("button", { name: /Bayeux/ }).click();

    await expect(dialog).toHaveCount(0);
    await expect
      .poll(async () => {
        const tiles = (await savedConfig(page))?.layout.pages[0].tiles;
        return tiles?.find((t) => t.id === "weather-1")?.location;
      })
      .toEqual(BAYEUX);
    // Hors du mode édition, la tuile affiche la météo de la nouvelle ville.
    await page.reload();
    await expect(page.getByRole("region", { name: "Météo" })).toContainText("Bayeux");
    await expect
      .poll(async () => (await tauriCalls(page, "weather_forecast")).at(-1)?.args)
      .toMatchObject({ latitude: BAYEUX.latitude, longitude: BAYEUX.longitude });
  });

  test("dit quand aucune ville ne correspond", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "Ville de la météo" });

    await dialog.getByRole("textbox", { name: "Nom de la ville" }).fill("Zzzz");
    await dialog.getByRole("button", { name: "Rechercher" }).click();

    await expect(dialog).toContainText("Aucune ville trouvée");
  });
});
