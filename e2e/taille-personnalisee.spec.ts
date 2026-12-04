// Taille de tuile personnalisée (#227) : largeur × hauteur en cases entières de la
// grille ; une taille qui ferait déborder la page est refusée.

import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Taille de tuile personnalisée", () => {
  test("une tuile prend exactement la place de ses cases", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();

    const clock = page.getByRole("region", { name: "Horloge" });
    await clock.getByRole("button", { name: "Réglages de Horloge" }).click();
    const dialog = page.getByRole("dialog", { name: "Réglages de Horloge" });
    await dialog.getByRole("combobox", { name: "Taille de Horloge" }).selectOption("custom");
    await dialog.getByRole("spinbutton", { name: "Largeur de Horloge en cases" }).fill("12");
    await dialog.getByRole("spinbutton", { name: "Largeur de Horloge en cases" }).blur();
    await dialog.getByRole("spinbutton", { name: "Hauteur de Horloge en cases" }).fill("8");
    await dialog.getByRole("spinbutton", { name: "Hauteur de Horloge en cases" }).blur();

    await expect
      .poll(async () => {
        const pages = (await savedConfig(page))?.layout.pages;
        return pages?.find((p) => p.home)?.tiles.find((t) => t.id === "clock-1")?.size;
      })
      .toBe("12x8");
    await expect(dialog.getByRole("combobox", { name: "Taille de Horloge" })).toHaveValue("custom");

    // Hors édition, la tuile couvre 3 × 2 cases : alignée sur la grille.
    await page.reload();
    const tile = page.getByRole("region", { name: "Horloge" });
    await expect(tile).toHaveAttribute("data-size", "2x2");
    // Attendre la fin de l'arrivée en cascade : le ressort grossit un peu la tuile.
    await tile.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const box = (await tile.boundingBox())!;
    const metrics = await page.evaluate(() => {
      const style = getComputedStyle(document.querySelector(".grid")!);
      return {
        unit: Number.parseFloat(style.gridTemplateColumns.split(" ")[0]),
        gap: Number.parseFloat(style.columnGap),
        row: Number.parseFloat(style.gridAutoRows),
      };
    });
    expect(box.width).toBeCloseTo(12 * metrics.unit + 11 * metrics.gap, 0);
    expect(box.height).toBeCloseTo(8 * metrics.row + 7 * metrics.gap, 0);
  });

  test("une taille qui ne tient pas dans la page est refusée", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Page notch" }).click();
    await page.getByRole("button", { name: "Modifier la disposition" }).click();

    // Encoche au format Petit : une seule rangée de cases.
    const clock = page.getByRole("region", { name: "Horloge" });
    await clock.getByRole("button", { name: "Réglages de Horloge" }).click();
    const dialog = page.getByRole("dialog", { name: "Réglages de Horloge" });
    await dialog.getByRole("combobox", { name: "Taille de Horloge" }).selectOption("custom");
    const height = dialog.getByRole("spinbutton", { name: "Hauteur de Horloge en cases" });
    await expect(height).toHaveAttribute("max", "4");
    await height.fill("8");
    await height.blur();

    await expect(dialog.getByRole("status")).toHaveText(/ne tient pas dans la page/);
    await expect(height).toHaveValue("4");
    // Rien n'est enregistré.
    expect(await savedConfig(page)).toBeUndefined();
  });
});
