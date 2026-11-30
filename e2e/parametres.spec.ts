import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Paramètres", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  });

  test("s'ouvre sur la section Général et se referme", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Paramètres", level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: "Général" })).toBeVisible();

    await page.getByRole("button", { name: "Fermer les paramètres" }).click();

    await expect(page.getByRole("region", { name: "Horloge" })).toBeVisible();
  });

  test("enregistre « Toujours au premier plan »", async ({ page }) => {
    await page.getByRole("switch", { name: "Toujours au premier plan" }).click();

    await expect.poll(async () => (await savedConfig(page))?.window.alwaysOnTop).toBe(true);
  });

  test("applique le thème Verre à toute l'interface", async ({ page }) => {
    await page.getByRole("button", { name: "Apparence" }).click();
    // Le bouton radio est caché sous l'aperçu du thème : on clique l'étiquette, comme un humain.
    await page.getByRole("radiogroup", { name: "Thème" }).getByText("Verre").click();

    await expect(page.locator("html")).toHaveAttribute("data-theme", "glass");
    await expect.poll(async () => (await savedConfig(page))?.appearance?.theme).toBe("glass");
  });

  test("montre les comptes connectés", async ({ page }) => {
    await page.getByRole("button", { name: "GitHub" }).click();
    await expect(page.getByRole("region", { name: "GitHub" })).toContainText("moi");

    await page.getByRole("button", { name: "Gmail" }).click();
    await expect(page.getByRole("region", { name: "Gmail" })).toContainText("moi@example.com");
  });
});
