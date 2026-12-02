import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

const field = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: /Raccourci pour ouvrir l'encoche/ });

test.describe("Raccourci global de l'encoche", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  });

  test("montre Ctrl + Alt + Espace et retient de nouvelles touches", async ({ page }) => {
    await expect(field(page)).toContainText("Espace");

    await field(page).click();
    await expect(field(page)).toContainText("Appuyez sur les touches");
    await page.keyboard.press("Control+Shift+KeyK");

    await expect
      .poll(async () => (await savedConfig(page))?.window.toggleShortcut)
      .toBe("Ctrl+Shift+K");
    await expect(field(page)).toContainText("Maj");
    // Le relâchement des touches ne relance pas l'attente.
    await expect(field(page)).not.toContainText("Appuyez");

    await page.getByRole("button", { name: "Remettre Ctrl + Alt + Espace" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.window.toggleShortcut)
      .toBe("Ctrl+Alt+Space");
  });

  test.describe("raccourci déjà pris", () => {
    test.use({ tauri: { shortcut_status: { state: "taken", command: "" } } });

    test("le dit clairement", async ({ page }) => {
      await expect(page.getByRole("alert")).toContainText("déjà pris par une autre application");
    });
  });

  test.describe("sous Wayland", () => {
    test.use({
      tauri: {
        shortcut_status: {
          state: "unavailable",
          command: "/usr/bin/augmented-pc-deck --toggle-notch",
        },
      },
    });

    test("donne la commande à lier dans les raccourcis du bureau", async ({ page }) => {
      await expect(field(page)).toBeDisabled();
      await expect(page.getByText("/usr/bin/augmented-pc-deck --toggle-notch")).toBeVisible();
    });
  });
});
