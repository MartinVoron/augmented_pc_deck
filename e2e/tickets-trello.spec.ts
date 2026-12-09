// Tuile « Tickets assignés » (Trello) : cartes listées, et rendu en clair et en sombre.

import { DEFAULT_APPEARANCE, type Theme } from "../src/lib/appearance";
import type { TileConfig } from "../src/lib/grid/defaultLayout";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

/** Configuration avec une seule tuile Tickets assignés en 8×4, dans le thème demandé. */
function configWith(theme: Theme) {
  const config = defaultConfig();
  config.appearance = { ...DEFAULT_APPEARANCE, theme };
  config.layout.pages = [
    {
      id: "accueil",
      name: "Accueil",
      home: true,
      tiles: [
        { id: "trello-1", kind: "trello", title: "Tickets assignés", size: "8x4" } as TileConfig,
      ],
    },
  ];
  return config;
}

test.describe("Tickets assignés (Trello)", () => {
  test.use({ tauri: { settings_get: configWith("dark") } });

  test("affiche le nombre de tickets et les cartes assignées", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Tickets assignés", exact: true });
    await expect(tile).toBeVisible({ timeout: 30_000 });
    await expect(tile).toContainText("2 tickets");
    await expect(tile).toContainText("Refaire la page des paramètres");
    await expect(tile).toContainText("Corriger le défilement");
  });
});

for (const theme of ["light", "dark"] as const) {
  test.describe(`Capture ${theme}`, () => {
    test.use({ tauri: { settings_get: configWith(theme) }, deviceScaleFactor: 2 });

    test(`capture la tuile (${theme})`, async ({ page }) => {
      await page.goto("/");
      const tile = page.getByRole("region", { name: "Tickets assignés", exact: true });
      await expect(tile).toContainText("Corriger le défilement", { timeout: 30_000 });
      await page.waitForTimeout(300);
      await tile.screenshot({ path: `/tmp/shots/tickets-${theme}.png` });
    });
  });
}
