import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

async function openButtons(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  await page.getByRole("button", { name: "Apparence" }).click();
  await page.getByRole("button", { name: "Boutons" }).click();
}

const rootVar = (page: import("@playwright/test").Page, name: string) =>
  page.evaluate((n) => document.documentElement.style.getPropertyValue(n), name);

test.describe("Apparence : sous-page Boutons", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await openButtons(page);
  });

  test("règle le style des boutons de l'encoche, sans toucher à l'application", async ({
    page,
  }) => {
    const notch = page.locator(".row", { hasText: "Encoche (lecture)" });
    await notch.getByRole("button", { name: "En relief" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.buttons?.notch?.style)
      .toBe("relief");
    await expect(
      page.locator(".row", { hasText: "Application" }).getByRole("button", { name: "Thème" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("colore les boutons de l'application, puis la couleur revient au thème", async ({
    page,
  }) => {
    await page.getByLabel("Couleur des boutons : Application").fill("#ff8800");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.buttons?.app?.color)
      .toBe("#ff8800");
    await expect.poll(() => rootVar(page, "--key-bg")).toBe("#ff8800");

    await page
      .locator(".row", { hasText: "Application" })
      .last()
      .getByRole("button", { name: "Défaut" })
      .click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.buttons?.app?.color)
      .toBeUndefined();
    await expect.poll(() => rootVar(page, "--key-bg")).toBe("");
  });

  test("réinitialise la sous-page", async ({ page }) => {
    await page.getByLabel("Couleur des boutons : Page de l'encoche").fill("#00ff00");
    await page
      .locator(".row", { hasText: "Page de l'encoche" })
      .getByRole("button", { name: "À plat" })
      .click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.buttons?.notchPage?.style)
      .toBe("flat");

    await page.getByRole("button", { name: "Réinitialiser" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.buttons)
      .toBeUndefined();
  });
});
