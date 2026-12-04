// Formats de taille (#194) : une page pleine refuse une nouvelle tuile, et le format
// choisi donne sa taille à la fenêtre.

import type { TileConfig } from "../src/lib/grid/defaultLayout";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { savedConfig, tauriCalls } from "./tauri-mock";
import type { Page } from "@playwright/test";

/** Écran disponible vu par la page (Playwright n'émule que la fenêtre). */
function fakeScreen(page: Page, width: number, height: number) {
  return page.addInitScript(
    ([width, height]) => {
      Object.defineProperty(screen, "availWidth", { get: () => width });
      Object.defineProperty(screen, "availHeight", { get: () => height });
    },
    [width, height],
  );
}

test.describe("Page pleine", () => {
  test("la page de l'encoche refuse une tuile de plus que son format", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Page notch" }).click();
    await page.getByRole("button", { name: "Modifier la disposition" }).click();

    // Petit : 16 × 4 cases, déjà occupées par l'horloge et la musique (8 × 4 chacune).
    await expect(page.getByRole("status").filter({ hasText: "Page pleine" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ajouter", exact: true })).toHaveCount(0);
    // Une tuile ne peut pas grandir au-delà de la place.
    await page
      .getByRole("region", { name: "Horloge" })
      .getByRole("button", { name: "Réglages de Horloge" })
      .click();
    const size = page
      .getByRole("dialog", { name: "Réglages de Horloge" })
      .getByRole("combobox", { name: "Taille de Horloge" });
    await expect(size.locator("option[value='2x2']")).toHaveJSProperty("disabled", true);
    await expect(size.locator("option[value='1x1']")).toHaveJSProperty("disabled", false);
  });

  test("un panneau plus grand laisse de la place", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await page.getByRole("combobox", { name: "Taille du panneau ouvert" }).selectOption("medium");
    await expect.poll(async () => (await savedConfig(page))?.window.notchSize).toBe("medium");

    await page.getByRole("tab", { name: "Page notch" }).click();
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect
      .poll(async () => {
        const pages = (await savedConfig(page))?.layout.pages;
        return pages?.find((p) => p.notch)?.tiles.length;
      })
      .toBe(3);
  });

  test.describe("page de la fenêtre remplie", () => {
    const config = defaultConfig();
    config.layout.pages[1].tiles = Array.from(
      { length: 60 },
      (_, i) => ({ id: `clock-${i}`, kind: "clock", title: "Horloge", size: "4x4" }) as TileConfig,
    );
    test.use({ tauri: { settings_get: config } });

    test("refuse une tuile quand la fenêtre est pleine", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("tab", { name: /Travail/ }).click();
      await page.getByRole("button", { name: "Modifier la disposition" }).click();
      await expect(page.getByRole("status").filter({ hasText: "Page pleine" })).toBeVisible();

      // L'accueil, lui, a encore de la place.
      await page.getByRole("tab", { name: /Accueil/ }).click();
      await expect(page.getByRole("button", { name: "Ajouter", exact: true })).toBeVisible();
    });
  });
});

test.describe("Taille de la fenêtre", () => {
  test("le format choisi donne sa taille à la fenêtre", async ({ page }) => {
    await fakeScreen(page, 1920, 1040);
    await page.goto("/");
    await expect
      .poll(async () => (await tauriCalls(page, "plugin:window|set_size")).length)
      .toBe(1);

    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    const select = page.getByRole("combobox", { name: "Taille de la fenêtre" });
    await expect(select).toHaveValue("medium");
    await expect(
      page.getByRole("img", { name: "Tuiles de la fenêtre : 24 × 16 cases" }),
    ).toBeVisible();

    await select.selectOption("large");
    await expect
      .poll(async () => (await tauriCalls(page, "plugin:window|set_size")).length)
      .toBe(2);
    const [medium, large] = (await tauriCalls(page, "plugin:window|set_size")).map(
      (call) => (call.args?.value as { Logical: { width: number; height: number } }).Logical,
    );
    // Deux colonnes et une ligne de plus : 2 × 152 et 152 pixels.
    expect(large.width - medium.width).toBe(304);
    expect(large.height - medium.height).toBe(152);
    const resizable = await tauriCalls(page, "plugin:window|set_resizable");
    expect(resizable.at(-1)?.args).toMatchObject({ value: false });

    // Personnalisé : la fenêtre redevient libre, sans changer de taille.
    await select.selectOption("custom");
    await expect
      .poll(async () => (await tauriCalls(page, "plugin:window|set_resizable")).at(-1)?.args)
      .toMatchObject({ value: true });
    expect(await tauriCalls(page, "plugin:window|set_size")).toHaveLength(2);
  });

  test.describe("sur un petit écran", () => {
    test("le format Grand perd les cases qui ne tiennent pas", async ({ page }) => {
      // 1920 × 1080 à 150 %, moins la barre des tâches : 1280 × 690 pixels logiques.
      await fakeScreen(page, 1280, 690);
      await page.goto("/");
      await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
      await page.getByRole("combobox", { name: "Taille de la fenêtre" }).selectOption("large");

      await expect
        .poll(async () => (await tauriCalls(page, "plugin:window|set_size")).length)
        .toBe(2);
      const size = (await tauriCalls(page, "plugin:window|set_size")).at(-1)?.args?.value as {
        Logical: { width: number; height: number };
      };
      expect(size.Logical.width).toBeLessThanOrEqual(1280);
      expect(size.Logical.height).toBeLessThanOrEqual(690);
    });
  });
});
