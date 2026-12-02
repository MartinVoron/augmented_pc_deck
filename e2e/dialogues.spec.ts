import { expect, test } from "./fixtures";

test.describe("Fenêtres de dialogue", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("region", { name: "Minuteurs" })
      .getByRole("button", { name: "Nouveau minuteur" })
      .click();
  });

  test("prend le focus et le garde à l'intérieur", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "Nouveau minuteur" });
    await expect(dialog.getByRole("textbox", { name: "Nom" })).toBeFocused();

    // Plus de Tab qu'il n'y a d'éléments : le focus ne doit jamais sortir de la fenêtre.
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Shift+Tab");
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  });

  test("Échap ferme et rend le focus au bouton d'origine", async ({ page }) => {
    await page.keyboard.press("Escape");

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page
        .getByRole("region", { name: "Minuteurs" })
        .getByRole("button", { name: "Nouveau minuteur" }),
    ).toBeFocused();
  });

  test("le voile suit le thème", async ({ page }) => {
    const scrim = page.locator(".backdrop");
    const dark = await scrim.evaluate((node) => getComputedStyle(node).backgroundColor);

    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    const light = await scrim.evaluate((node) => getComputedStyle(node).backgroundColor);

    expect(dark).toBe("rgba(0, 0, 0, 0.55)");
    expect(light).not.toBe(dark);
  });
});
