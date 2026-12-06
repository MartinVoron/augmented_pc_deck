// Tuile « Presse-papiers » : l'historique du plus récent au plus ancien, et un clic
// recopie l'entrée dans le presse-papiers.

import type { TileConfig } from "../src/lib/grid/defaultLayout";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import type { Config } from "../src/lib/modules/settings";
import { expect, test } from "./fixtures";
import { tauriCalls } from "./tauri-mock";

const now = Date.now();

function configWithClipboard(): Config {
  const config = defaultConfig();
  const tile = {
    id: "clipboard-1",
    kind: "clipboard",
    title: "Presse-papiers",
    size: "2x2",
  } as TileConfig;
  config.layout.pages = [{ id: "accueil", name: "Accueil", home: true, tiles: [tile] }];
  return config;
}

const history = [
  { text: "https://example.com/recette", copiedAt: now - 60e3 },
  { text: "Première ligne\nSeconde ligne", copiedAt: now - 3600e3 },
];

test.describe("Presse-papiers", () => {
  test.use({
    tauri: {
      settings_get: configWithClipboard(),
      clipboard_history: history,
      clipboard_copy: undefined,
    },
  });

  test("affiche les textes copiés, le plus récent en premier", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Presse-papiers" });

    const entries = tile.getByRole("button", { name: /^Recopier : / });
    await expect(entries).toHaveCount(2);
    await expect(entries.nth(0)).toContainText("https://example.com/recette");
    await expect(entries.nth(1)).toContainText("Première ligne");
    await expect(entries.nth(1)).not.toContainText("Seconde ligne");
  });

  test("un clic recopie l'entrée choisie", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Presse-papiers" });

    await tile.getByRole("button", { name: /Recopier : Première ligne/ }).click();

    await expect
      .poll(async () => (await tauriCalls(page, "clipboard_copy")).at(-1)?.args)
      .toEqual({ text: "Première ligne\nSeconde ligne" });
    await expect(tile.getByText("copié")).toBeVisible();
  });
});

test.describe("Presse-papiers vide", () => {
  test.use({ tauri: { settings_get: configWithClipboard(), clipboard_history: [] } });

  test("indique qu'il n'y a encore rien", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Presse-papiers" })).toContainText(
      "Rien n'a encore été copié.",
    );
  });
});
