import { expect, test } from "./fixtures";

test.use({ deviceScaleFactor: 2 });

const THEMES = ["glass", "dark", "light"] as const;

test.describe("Case à cocher lisible dans chaque thème", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  for (const theme of THEMES) {
    test(`thème ${theme} : contour visible, coche visible`, async ({ page }) => {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const box = page
        .getByRole("region", { name: "Tâches à faire" })
        .getByRole("checkbox")
        .first();
      const border = await box.evaluate((el) => getComputedStyle(el));
      expect(border.borderTopWidth).toBe("1px");
      expect(border.borderTopStyle).toBe("solid");
      expect(border.borderTopColor).not.toBe("rgba(0, 0, 0, 0)");

      await box.check();
      const checked = await box.evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(checked).not.toBe("rgba(0, 0, 0, 0)");
    });
  }

  test("captures clair et sombre", async ({ page }) => {
    for (const theme of ["dark", "light"] as const) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const box = page.getByRole("region", { name: "Tâches à faire" });
      await box.screenshot({ path: `/mnt/project-files/case-a-cocher/tuile-${theme}.png` });
    }
  });
});
