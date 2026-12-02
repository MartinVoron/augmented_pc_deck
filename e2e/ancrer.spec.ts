import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Bouton Ancrer de la barre de titre", () => {
  test("ancre à gauche par défaut", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Ancrer en encoche à gauche de l'écran" }).click();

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

    const dock = page.getByRole("button", { name: "Ancrer en encoche en haut de l'écran" });
    await expect(dock).toHaveAttribute("title", "Ancrer en haut");
    await expect(dock.locator("svg.lucide-panel-top-dashed")).toBeVisible();
    await dock.click();

    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("top");
  });
});
