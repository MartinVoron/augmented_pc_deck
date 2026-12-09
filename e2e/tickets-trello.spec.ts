// Tuile « Tickets assignés » (Trello) : nombre de tickets et cartes listées.

import type { TileConfig } from "../src/lib/grid/defaultLayout";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

/** Configuration avec une seule tuile Tickets assignés en 8×4. */
function configWith() {
  const config = defaultConfig();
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
  test.use({ tauri: { settings_get: configWith() } });

  test("affiche le nombre de tickets et les cartes assignées", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Tickets assignés", exact: true });
    await expect(tile).toBeVisible({ timeout: 30_000 });
    await expect(tile).toContainText("2 tickets");
    await expect(tile).toContainText("Refaire la page des paramètres");
    await expect(tile).toContainText("Corriger le défilement");
  });
});
