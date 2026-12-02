import { fail } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

test.describe("Comptes déconnectés", () => {
  test.use({
    tauri: {
      github_activity: fail("not_connected", "pas de jeton"),
      gmail_unread: fail("not_connected", "pas de jeton"),
    },
  });

  for (const service of ["GitHub", "Gmail"]) {
    test(`la tuile ${service} ouvre sa section des paramètres`, async ({ page }) => {
      await page.goto("/");

      await page
        .getByRole("region", { name: service })
        .getByRole("button", { name: "Se connecter" })
        .click();

      await expect(page.getByRole("heading", { level: 2, name: service })).toBeVisible();
      await expect(
        page
          .getByRole("navigation", { name: "Sections des paramètres" })
          .getByRole("button", { name: service }),
      ).toHaveAttribute("aria-current", "page");
    });
  }
});
