import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Rail en icônes colorées", () => {
  test("ni le nom de l'application ni le rail large : icônes seules", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 760 });
    await page.goto("/");

    // Pas de nom en haut à gauche, ni en bas : seulement la version pour le pied de page.
    await expect(page.getByText("Augmented PC Deck")).toHaveCount(0);
    await expect(page.getByText("0.1.0", { exact: true })).toBeVisible();

    // Rail fin : la largeur d'une icône, et les noms des pages ne s'affichent pas.
    const rail = page.getByRole("navigation", { name: "Pages" });
    const width = (await rail.boundingBox())?.width ?? 0;
    expect(width).toBeLessThanOrEqual(56);
    await expect(rail.getByRole("tab", { name: "Accueil" })).toBeAttached();
  });

  test("chaque page a une couleur d'icône, réglable dans Apparence > Pages", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 760 });
    await page.goto("/");

    const glyph = page.getByRole("tab", { name: "Accueil" }).locator(".glyph");
    const defaultColor = await glyph.evaluate((el) => getComputedStyle(el).color);
    expect(defaultColor).not.toBe("");

    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await page.getByRole("button", { name: "Apparence", exact: true }).click();
    await page.getByRole("button", { name: "Pages", exact: true }).click();
    await page.getByLabel("Couleur de l'icône : Accueil").fill("#ff0000");

    await expect
      .poll(async () => (await savedConfig(page))?.layout?.pages?.[0]?.color)
      .toBe("#ff0000");

    // Choisir une page ferme les paramètres : l'icône de la page est rouge.
    await page.getByRole("tab", { name: "Accueil" }).click();
    await expect(glyph).toHaveCSS("color", "rgb(255, 0, 0)");
  });
});
