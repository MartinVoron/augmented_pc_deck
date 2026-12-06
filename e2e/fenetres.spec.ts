// Tuile « Fenêtres » : chaque bouton range la fenêtre active à sa position, et une erreur
// du système (Linux, aucune fenêtre) s'affiche sous la grille.

import type { TileConfig } from "../src/lib/grid/defaultLayout";
import { defaultConfig, fail } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { tauriCalls } from "./tauri-mock";

const POSITIONS = [
  "Quart haut gauche",
  "Moitié haute",
  "Quart haut droit",
  "Moitié gauche",
  "Moitié droite",
  "Quart bas gauche",
  "Moitié basse",
  "Quart bas droit",
];

function fenetresOnly() {
  const config = defaultConfig();
  config.layout.pages = [
    {
      id: "fenetres",
      name: "Fenêtres",
      home: true,
      tiles: [{ id: "fenetres-1", kind: "fenetres", title: "Fenêtres", size: "8x8" } as TileConfig],
    },
  ];
  return config;
}

test.describe("Tuile Fenêtres", () => {
  test.use({ tauri: { settings_get: fenetresOnly() } });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
  });

  test("affiche les huit positions accessibles", async ({ page }) => {
    const tile = page.getByRole("region", { name: "Fenêtres" });
    for (const name of POSITIONS) {
      await expect(tile.getByRole("button", { name, exact: true })).toBeVisible();
    }
  });

  test("ranger envoie la position choisie", async ({ page }) => {
    const tile = page.getByRole("region", { name: "Fenêtres" });
    await tile.getByRole("button", { name: "Quart bas droit", exact: true }).click();
    await tile.getByRole("button", { name: "Moitié gauche", exact: true }).click();

    expect((await tauriCalls(page, "fenetres_snap")).map((c) => c.args)).toEqual([
      { position: "bottomRight" },
      { position: "left" },
    ]);
  });
});

test.describe("Tuile Fenêtres sans fenêtre à ranger", () => {
  test.use({
    tauri: {
      settings_get: fenetresOnly(),
      fenetres_snap: fail("other", "Aucune fenêtre à ranger : activez d'abord la fenêtre."),
    },
  });

  test("affiche le message d'erreur sous la grille", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Fenêtres" });
    await tile.getByRole("button", { name: "Moitié gauche", exact: true }).click();

    await expect(tile.getByRole("alert")).toHaveText(
      "Aucune fenêtre à ranger : activez d'abord la fenêtre.",
    );
  });
});
