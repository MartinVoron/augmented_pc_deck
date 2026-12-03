// Mode disposition et vue normale : aucune taille de tuile ne cache un bouton (#255).
// Les réglages d'une tuile (taille, Raccourcis…, Ville…) s'ouvrent dans une fenêtre.

import type { TileConfig } from "../src/lib/grid/defaultLayout";
import type { TileSize } from "../src/lib/grid/types";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { unreachableControls } from "./controles";

const SIZES: TileSize[] = ["1x1", "2x1", "3x1", "1x2", "2x2"];

/** Tuiles qui ont des réglages propres, avec le bouton de ces réglages. */
const TILES = [
  { kind: "launcher", title: "Raccourcis", option: "Raccourcis…" },
  { kind: "weather", title: "Météo", option: "Ville…" },
];

for (const size of SIZES) {
  test.describe(`Tuiles ${size}`, () => {
    test.use({
      tauri: {
        settings_get: (() => {
          const config = defaultConfig();
          config.layout.pages = TILES.map(({ kind, title }, i) => ({
            id: kind,
            name: title,
            home: i === 0,
            tiles: [{ id: `${kind}-1`, kind, title, size } as TileConfig],
          }));
          return config;
        })(),
      },
    });

    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/");
    });

    for (const { title, option } of TILES) {
      test(`${title} : réglages et « ${option} » accessibles`, async ({ page }) => {
        await page
          .getByRole("navigation", { name: "Pages" })
          .getByText(title, { exact: true })
          .click();
        await page.getByRole("button", { name: "Modifier la disposition" }).click();
        const tile = page.getByRole("region", { name: title });
        await expect.poll(() => unreachableControls(tile)).toEqual([]);

        await tile.getByRole("button", { name: `Réglages de ${title}` }).click();
        const dialog = page.getByRole("dialog", { name: `Réglages de ${title}` });
        await expect(dialog.getByRole("button", { name: option })).toBeVisible();
        await expect.poll(() => unreachableControls(dialog)).toEqual([]);
      });
    }
  });
}

for (const size of SIZES) {
  test.describe(`Raccourcis vides ${size}`, () => {
    test.use({
      tauri: {
        settings_get: (() => {
          const config = defaultConfig();
          config.layout.pages = [
            {
              id: "launcher",
              name: "Raccourcis",
              home: true,
              tiles: [
                { id: "launcher-1", kind: "launcher", title: "Raccourcis", size } as TileConfig,
              ],
            },
          ];
          return config;
        })(),
      },
    });

    test("« Ajouter un raccourci » accessible", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/");
      const tile = page.getByRole("region", { name: "Raccourcis" });
      await expect(tile.getByRole("button", { name: "Ajouter un raccourci" })).toBeVisible();
      await expect.poll(() => unreachableControls(tile)).toEqual([]);
    });
  });
}
