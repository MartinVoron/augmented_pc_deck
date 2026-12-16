import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

async function pick(page: Page, button: string, path: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  await page.getByRole("button", { name: "Apparence" }).click();
  await page.evaluate((chosen) => {
    (window as unknown as { __dialogPath: string }).__dialogPath = chosen;
  }, path);
  await page.getByRole("button", { name: button }).click();
}

test.describe("Encoche : média et fond de page", () => {
  test("règle une image pour l'encoche repliée, à la place du logo", async ({ page }) => {
    await pick(page, "Image ou vidéo de l'encoche…", "/tmp/logo.png");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchMedia)
      .toBe("fond-1.png");
    await page.getByRole("button", { name: "Retirer" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchMedia)
      .toBeUndefined();
  });

  test("un préréglage garde une copie du média de l'encoche", async ({ page }) => {
    await pick(page, "Image ou vidéo de l'encoche…", "/tmp/logo.png");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchMedia)
      .toBe("fond-1.png");

    await page.getByRole("textbox", { name: "Nom du préréglage" }).fill("Logo");
    await page.getByRole("button", { name: "Enregistrer les réglages actuels" }).click();
    await expect
      .poll(
        async () =>
          (await savedConfig(page))?.appearancePresets?.[0]?.appearance.custom?.notchMedia,
      )
      .toBe("fond-2.png");
  });

  test.describe("vidéo de fond de page", () => {
    test.use({ tauri: { appearance_background_import: "fond-4.webm" } });

    test("affiche la vidéo derrière les tuiles de la page de l'encoche", async ({ page }) => {
      await pick(page, "Fond de la page…", "/tmp/fond.webm");
      await expect
        .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchPageBackground)
        .toBe("fond-4.webm");

      const opacity = page.getByRole("slider", { name: "Transparence du fond de la page" });
      await opacity.focus();
      // Attendre la valeur affichée après chaque flèche : sous charge, une flèche rapide peut être perdue.
      for (let value = 95; value >= 60; value -= 5) {
        await page.keyboard.press("ArrowLeft");
        await expect(opacity).toHaveValue(String(value));
      }
      await expect
        .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchPageBackgroundOpacity)
        .toBe(60);

      // L'aperçu des paramètres montre la page de l'encoche avec son fond.
      await page.getByRole("button", { name: "Général", exact: true }).click();
      const layer = page.getByTestId("notch-preview").locator(".panel video.media");
      await expect(layer).toHaveCount(1);
      await expect(layer).toHaveJSProperty("muted", true);
      await expect(layer).toHaveCSS("opacity", "0.6");
    });
  });
});
