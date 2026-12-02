import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Rond jaune de la barre de titre", () => {
  test("revient en encoche à gauche par défaut", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Revenir en encoche (à gauche)" }).click();

    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("left");
  });

  test("reprend le dernier bord choisi dans les paramètres", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    const edge = page.getByLabel("Ancrer au bord de l'écran");

    // Ancrée en haut, puis revenue en fenêtre normale.
    await edge.selectOption("top");
    await expect.poll(async () => (await savedConfig(page))?.window.lastDock).toBe("top");
    await edge.selectOption("none");
    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("none");

    const dock = page.getByRole("button", { name: "Revenir en encoche (en haut)" });
    await expect(dock).toHaveAttribute("title", "Revenir en encoche");
    await dock.click();

    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("top");
  });
});

test.describe("Ronds de fenêtre", () => {
  for (const theme of ["glass", "dark", "light"]) {
    test(`thème ${theme} : deux petits ronds avec une ombre`, async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);

      const dots = page.locator(".titlebar .dot");
      await expect(dots).toHaveCount(2);
      for (const dot of await dots.all()) {
        const size = await dot.boundingBox();
        expect(size?.width).toBeLessThanOrEqual(11);
        expect(size?.height).toBeLessThanOrEqual(11);
        expect(await dot.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
      }
    });
  }
});
