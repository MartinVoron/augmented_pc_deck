import { expect, test } from "./fixtures";

test.describe("Icône de la page d'accueil : logo 08", () => {
  test("affiche le logo sombre en thème sombre et le logo clair en thème clair", async ({
    page,
  }) => {
    await page.goto("/");
    const accueil = page.getByRole("tab", { name: "Accueil" });
    const logoSombre = accueil.locator("img.logo-sombre");
    const logoClair = accueil.locator("img.logo-clair");

    await expect(logoSombre).toBeVisible();
    await expect(logoClair).toBeHidden();
    await expect(logoSombre).toHaveAttribute("src", /logo-08-sombre/);

    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await page.getByRole("button", { name: "Apparence" }).click();
    await page.locator("label.theme", { hasText: "Clair" }).click();
    await page.getByRole("button", { name: "Fermer les paramètres" }).click();

    await expect(logoClair).toBeVisible();
    await expect(logoSombre).toBeHidden();
    await expect(logoClair).toHaveAttribute("src", /logo-08-clair/);
    await expect(page.locator("html")).toHaveAttribute("data-scheme", "light");
  });
});
