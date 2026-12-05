// Mode présentation : Ctrl+Maj+P floute les textes personnels (e-mails, notifications, tâches).

import { expect, test } from "./fixtures";

test.describe("Mode présentation", () => {
  test("Ctrl+Maj+P floute les textes sensibles, puis les rend", async ({ page }) => {
    await page.goto("/");
    const sensible = page.locator("[data-sensible]").first();
    await expect(sensible).toBeVisible();
    expect(await sensible.evaluate((el) => getComputedStyle(el).filter)).toBe("none");

    await page.keyboard.press("Control+Shift+P");
    await expect(page.locator("html")).toHaveAttribute("data-presentation", "masque");
    await expect
      .poll(() => sensible.evaluate((el) => getComputedStyle(el).filter))
      .toContain("blur");

    await page.keyboard.press("Control+Shift+P");
    await expect(page.locator("html")).not.toHaveAttribute("data-presentation", /.*/);
    await expect.poll(() => sensible.evaluate((el) => getComputedStyle(el).filter)).toBe("none");
  });
});
