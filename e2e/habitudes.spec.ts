import type { TileConfig } from "../src/lib/grid/defaultLayout";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

/** Jour local d'aujourd'hui, au format AAAA-MM-JJ (comme `dayKey`). */
// Même fuseau que le navigateur de ce test (`timezoneId` dans playwright.config.ts).
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });

test.use({
  tauri: {
    settings_get: (() => {
      const config = defaultConfig();
      config.layout.pages = [
        {
          id: "accueil",
          name: "Accueil",
          home: true,
          tiles: [
            {
              id: "habits-1",
              kind: "habits",
              title: "Habitudes",
              size: "8x8",
              habits: [
                { id: "h1", name: "Méditer", days: [] },
                { id: "h2", name: "Marcher", days: [] },
              ],
            } as TileConfig,
          ],
        },
      ];
      return config;
    })(),
  },
});

test.describe("Tuile des habitudes", () => {
  test("coche une habitude pour aujourd'hui et enregistre", async ({ page }) => {
    await page.goto("/");
    const habits = page.getByRole("region", { name: "Habitudes" });
    await expect(habits).toContainText("Aujourd'hui : 0 sur 2");

    await habits.getByRole("checkbox", { name: "Faite aujourd'hui : Méditer" }).check();

    await expect(habits).toContainText("Aujourd'hui : 1 sur 2");
    await expect
      .poll(async () => {
        const config = await savedConfig(page);
        return config?.layout.pages[0].tiles[0].habits?.[0].days;
      })
      .toEqual([today()]);
  });

  test("ajoute une habitude", async ({ page }) => {
    await page.goto("/");
    const habits = page.getByRole("region", { name: "Habitudes" });

    await habits.getByRole("textbox", { name: "Nouvelle habitude" }).fill("Lire");
    await habits.getByRole("button", { name: "Ajouter l'habitude" }).click();

    await expect(habits.getByRole("listitem")).toHaveCount(3);
    await expect(habits).toContainText("Lire");
  });
});
