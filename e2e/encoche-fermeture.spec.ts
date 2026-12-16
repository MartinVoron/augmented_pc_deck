import { expect, test } from "./fixtures";
import { emitTauriEvent } from "./tauri-mock";

// Fermeture vers l'encoche : l'application reste affichée pendant le glissement, se découpe
// à la forme de la page de l'encoche, puis disparaît quand le glissement est fini.
test.describe("Fermeture vers l'encoche", () => {
  test.use({ viewport: { width: 1200, height: 800 } });

  test("l'application se découpe à la page de l'encoche puis s'efface", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".app-layer")).toBeVisible();
    await expect(page.locator(".app-layer")).not.toHaveAttribute("data-morphing");

    // Début du glissement : la page apparaît par-dessus l'application, qui reste montée.
    await emitTauriEvent(page, "dock-state", {
      edge: "left",
      expanded: true,
      refused: false,
      gliding: true,
    });
    const layer = page.locator(".app-layer");
    await expect(layer).toHaveAttribute("data-morphing", "true");
    await expect(page.locator(".dock")).toBeVisible();
    await expect(page.locator(".dock")).toHaveAttribute("data-gliding", "true");

    // La fenêtre se réduit pendant le glissement : l'application suit sans disparaître.
    await page.setViewportSize({ width: 700, height: 700 });
    await expect(layer).toBeVisible();
    // Fin de l'animation de découpe : le clip-path est celui de la page, collée au bord gauche.
    await expect
      .poll(async () => layer.evaluate((el) => getComputedStyle(el).clipPath), { timeout: 3000 })
      .not.toBe("none");
    await page.waitForTimeout(700);
    await page.screenshot({ path: "test-results/fermeture-morph.png" });

    // Glissement fini : seule la page reste, l'application est démontée.
    await page.setViewportSize({ width: 364, height: 656 });
    await emitTauriEvent(page, "dock-state", {
      edge: "left",
      expanded: false,
      refused: false,
      gliding: false,
    });
    await expect(page.locator(".app-layer")).toHaveCount(0);
    await expect(page.locator(".dock")).toBeVisible();
  });
});
