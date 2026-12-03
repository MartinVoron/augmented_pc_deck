import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Apparence : thème personnalisé", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await page.getByRole("button", { name: "Apparence" }).click();
  });

  test("applique la couleur et la transparence de l'application, puis les remet", async ({
    page,
  }) => {
    const html = page.locator("html");
    await page.getByLabel("Couleur : Application").fill("#ff0000");

    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.app?.color)
      .toBe("#ff0000");
    await expect
      .poll(() => html.evaluate((el) => el.style.getPropertyValue("--app-bg")))
      .toContain("#ff0000");

    const opacity = page.getByLabel("Opacité : Application");
    await opacity.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.app?.opacity)
      .toBe(90);
    await expect
      .poll(() => html.evaluate((el) => el.style.getPropertyValue("--app-bg")))
      .toContain("rgb(255 0 0 / 0.9)");

    await page.getByRole("button", { name: "Réinitialiser" }).click();

    await expect.poll(async () => (await savedConfig(page))?.appearance?.custom).toBeUndefined();
    await expect.poll(() => html.evaluate((el) => el.style.getPropertyValue("--app-bg"))).toBe("");
  });

  test("règle l'encoche et la page de l'encoche séparément", async ({ page }) => {
    const html = page.locator("html");
    await page.getByLabel("Couleur : Encoche").fill("#00ff00");

    await expect
      .poll(() => html.evaluate((el) => el.style.getPropertyValue("--notch-fill")))
      .toBe("#00ff00");
    await expect
      .poll(() => html.evaluate((el) => el.style.getPropertyValue("--notch-page-fill")))
      .toBe("");
  });
});
