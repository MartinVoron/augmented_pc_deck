// Tuile Temps par projet : suivre un projet à la fois, gérer la liste, captures des deux thèmes.

import { mkdirSync } from "node:fs";
import type { TileConfig } from "../src/lib/grid/defaultLayout";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

const MINUTE = 60_000;

/** Une seule page avec la tuile de suivi ; `startedAt` fixe la session en cours. */
function suiviConfig(theme: "light" | "dark", startedAt: number | null) {
  const config = defaultConfig();
  config.appearance = {
    ...config.appearance,
    theme,
    blur: config.appearance?.blur ?? 0,
  } as typeof config.appearance;
  const tile = {
    id: "suivi-1",
    kind: "suivi",
    title: "Temps par projet",
    size: "8x8",
    projects: [
      { id: "projet-1", name: "Augmented PC Deck", totalMs: 125 * MINUTE },
      { id: "projet-2", name: "Site perso", totalMs: 42 * MINUTE },
      { id: "projet-3", name: "Migration Linux", totalMs: 0 },
    ],
    tracking: startedAt === null ? null : { projectId: "projet-1", startedAt },
  } as TileConfig;
  config.layout.pages = [{ id: "suivi", name: "Suivi", home: true, tiles: [tile] }];
  return config;
}

async function savedTile(page: Parameters<typeof savedConfig>[0]) {
  const config = await savedConfig(page);
  return config?.layout.pages[0].tiles.find((t) => t.id === "suivi-1");
}

test.describe("Tuile Temps par projet", () => {
  test.use({ tauri: { settings_get: suiviConfig("dark", null) } });

  test("suit un seul projet à la fois et enregistre le cumul", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Temps par projet" });

    await tile.getByRole("button", { name: "Démarrer Site perso" }).click();
    await expect.poll(async () => (await savedTile(page))?.tracking?.projectId).toBe("projet-2");

    await tile.getByRole("button", { name: "Démarrer Migration Linux" }).click();
    await expect
      .poll(async () => {
        const t = await savedTile(page);
        return [t?.tracking?.projectId, t?.projects?.find((p) => p.id === "projet-2")?.totalMs];
      })
      .toEqual(["projet-3", expect.any(Number)]);
    await expect(tile.getByRole("button", { name: "Arrêter Migration Linux" })).toBeVisible();
  });

  test("ajoute, renomme et supprime un projet", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Temps par projet" });

    await tile.getByRole("textbox", { name: "Nouveau projet" }).fill("  Vidéo ");
    await tile.getByRole("button", { name: "Ajouter le projet" }).click();
    await expect.poll(async () => (await savedTile(page))?.projects?.at(-1)?.name).toBe("Vidéo");

    await tile.getByRole("listitem").filter({ hasText: "Vidéo" }).hover();
    await tile.getByRole("button", { name: "Renommer Vidéo" }).click();
    await tile.getByRole("textbox", { name: "Nom du projet" }).fill("Vidéo démo");
    await tile.getByRole("textbox", { name: "Nom du projet" }).press("Enter");
    await expect
      .poll(async () => (await savedTile(page))?.projects?.at(-1)?.name)
      .toBe("Vidéo démo");

    await tile.getByRole("listitem").filter({ hasText: "Vidéo démo" }).hover();
    await tile.getByRole("button", { name: "Supprimer Vidéo démo" }).click();
    await expect.poll(async () => (await savedTile(page))?.projects?.length).toBe(3);
  });
});

for (const theme of ["light", "dark"] as const) {
  test.describe(`Capture ${theme}`, () => {
    test.use({
      tauri: { settings_get: suiviConfig(theme, Date.now() - 12 * MINUTE) },
      deviceScaleFactor: 2,
    });

    test(`affiche le suivi en cours (${theme})`, async ({ page }) => {
      await page.goto("/");
      const tile = page.getByRole("region", { name: "Temps par projet" });
      await expect(tile.getByText("Augmented PC Deck")).toBeVisible();
      await expect(tile.getByText("2 h 17")).toBeVisible();
      if (process.env.CAPTURES_SUIVI) {
        mkdirSync(process.env.CAPTURES_SUIVI, { recursive: true });
        await tile.screenshot({ path: `${process.env.CAPTURES_SUIVI}/suivi-${theme}.png` });
      }
    });
  });
}
