// Mode présentation : Ctrl+Maj+P floute les textes personnels (e-mails, notifications, tâches).

import { expect, test } from "./fixtures";

for (const theme of ["glass", "dark", "light"]) {
  test.describe(`Mode présentation, thème ${theme}`, () => {
    test("Ctrl+Maj+P floute les textes sensibles, puis les rend", async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const sensible = page.locator("[data-sensible]").first();
      await expect(sensible).toBeVisible();
      expect(await sensible.evaluate((el) => getComputedStyle(el).filter)).toBe("none");

      await page.keyboard.press("Control+Shift+P");
      await expect(page.locator("html")).toHaveAttribute("data-presentation", "masque");
      await expect
        .poll(() => sensible.evaluate((el) => getComputedStyle(el).filter))
        .toContain("blur");
      // Tous les éléments marqués sont floutés, pas seulement le premier.
      const filtres = await page
        .locator("[data-sensible]")
        .evaluateAll((els) => els.map((el) => getComputedStyle(el).filter));
      expect(filtres.length).toBeGreaterThan(0);
      for (const filtre of filtres) expect(filtre).toContain("blur");

      await page.keyboard.press("Control+Shift+P");
      await expect(page.locator("html")).not.toHaveAttribute("data-presentation", /.*/);
      await expect.poll(() => sensible.evaluate((el) => getComputedStyle(el).filter)).toBe("none");
    });
  });
}
