// Cadrage du média de l'encoche : la partie visible se règle dans les réglages et s'applique à l'encoche.

import type { Config } from "../src/lib/modules/settings";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Encoche : cadrage du média", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      (window as unknown as { __dialogPath: string }).__dialogPath = "/tmp/logo.png";
    });
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await page.getByRole("button", { name: "Apparence" }).click();
    await page.getByRole("button", { name: "Image ou vidéo de l'encoche…" }).click();
    await expect(page.getByRole("application", { name: "Partie affichée" })).toBeVisible();
  });

  test("déplace la partie affichée au clavier, puis enregistre le cadrage", async ({ page }) => {
    const frame = page.getByRole("application", { name: "Partie affichée" });
    await frame.focus();
    await page.keyboard.press("ArrowLeft");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchMediaFocus)
      .toEqual({ x: 55, y: 50, zoom: 100 });
  });

  test("l'aperçu de l'encoche est découpé à sa forme", async ({ page }) => {
    const body = page.getByRole("application", { name: "Partie affichée" }).locator(".focus-body");
    await expect(body).toHaveCSS("clip-path", /^path\(/);
  });

  test("retirer le média remet son cadrage par défaut", async ({ page }) => {
    await page.getByLabel("Zoom").focus();
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchMediaFocus?.zoom)
      .toBe(105);
    await page.getByRole("button", { name: "Retirer" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchMediaFocus)
      .toBeUndefined();
  });

  test("cadre aussi le fond de la page de l'encoche", async ({ page }) => {
    await page.getByRole("button", { name: "Fond de la page…" }).click();
    const frame = page.getByRole("application", { name: "Partie affichée (fond de la page)" });
    await expect(frame).toBeVisible();
    await frame.focus();
    await page.keyboard.press("ArrowLeft");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchPageFocus)
      .toEqual({ x: 55, y: 50, zoom: 100 });
  });

  test("règle le zoom, puis remet le cadrage par défaut", async ({ page }) => {
    await page.getByLabel("Zoom").focus();
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchMediaFocus?.zoom)
      .toBe(105);

    await page.getByRole("button", { name: "Recentrer" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchMediaFocus)
      .toBeUndefined();
  });
});

function withFocus(): Config {
  const config: Config = defaultConfig();
  config.window.dock = "top";
  config.appearance = {
    custom: { notchMedia: "fond-1.png", notchMediaFocus: { x: 20, y: 30, zoom: 150 } },
  } as unknown as Config["appearance"];
  return config;
}

test.describe("Encoche : cadrage appliqué à l'encoche", () => {
  test.use({
    tauri: {
      settings_get: withFocus(),
      dock_status: { edge: "top", expanded: false, refused: false },
    },
  });

  test("applique la position et le zoom enregistrés au média de l'encoche", async ({ page }) => {
    await page.goto("/");
    const layer = page.locator(".dock .body .notch-fill .media").first();
    await expect(layer).toBeVisible();
    await expect(layer).toHaveCSS("object-position", "20% 30%");
    await expect(layer).toHaveCSS("transform", "matrix(1.5, 0, 0, 1.5, 0, 0)");
  });
});

function withLeftDock(): Config {
  const config: Config = defaultConfig();
  config.window.dock = "none";
  config.window.lastDock = "left";
  config.appearance = { custom: { notchMedia: "fond-1.png" } } as unknown as Config["appearance"];
  return config;
}

test.describe("Encoche : aperçu au bord de l'ancrage", () => {
  test.use({
    tauri: {
      settings_get: withLeftDock(),
      dock_status: { edge: "none", expanded: false, refused: false },
    },
  });

  test("l'aperçu de l'encoche prend le sens du bord ancré (ici à gauche : en hauteur)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await page.getByRole("button", { name: "Apparence" }).click();
    const frame = page.getByRole("application", { name: "Partie affichée" });
    await expect(frame).toBeVisible();
    const box = await frame.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThan(box?.width ?? 0);
  });
});
