// Connexion Google commune à Gmail et à l'agenda (#464) : quand Gmail est déjà connecté,
// l'agenda propose d'autoriser le droit à l'agenda, sans demander d'identifiant OAuth.

import { fail } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

test.describe("Agenda avec Gmail déjà connecté", () => {
  test.use({
    tauri: {
      calendar_account: null,
      calendar_agenda: fail("not_connected", "pas de connexion Google Agenda"),
    },
  });

  for (const theme of ["dark", "light"]) {
    test(`propose d'autoriser l'agenda sans identifiant (${theme})`, async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);

      await page.getByRole("button", { name: "Paramètres" }).click();
      await page
        .getByRole("navigation", { name: "Sections des paramètres" })
        .getByRole("button", { name: /Agenda/ })
        .click();

      await expect(page.getByRole("heading", { level: 2, name: "Agenda" })).toBeVisible();
      await expect(page.getByText("Gmail est connecté avec moi@example.com")).toBeVisible();
      await expect(page.getByRole("button", { name: "Autoriser l'agenda" })).toBeVisible();
      await expect(page.getByLabel("ID client")).toHaveCount(0);
    });
  }
});
