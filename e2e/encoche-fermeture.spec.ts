import { expect, test } from "./fixtures";
import { emitTauriEvent } from "./tauri-mock";

// Fermeture vers l'encoche : l'application et la page de l'encoche sont le même composant.
// L'application est la surface (fenêtre normale), se réduit avec la fenêtre pendant le
// glissement, puis s'efface sous la page qui occupe la même surface.
test.describe("Fermeture vers l'encoche", () => {
  test.use({ viewport: { width: 1200, height: 800 } });

  test("l'application se réduit dans la surface de l'encoche puis s'efface", async ({ page }) => {
    await page.goto("/");
    const dock = page.locator(".dock");
    const island = page.locator(".island").first();
    // Fenêtre normale : l'application remplit la surface, sans forme d'encoche.
    await expect(dock).toHaveAttribute("data-app", "true");
    await expect(page.locator(".app-surface")).toBeVisible();
    await expect(page.getByRole("region", { name: "Horloge" }).first()).toBeVisible();
    expect((await island.boundingBox())?.width).toBe(1200);
    // Ni le trait de la musique ni le fond de la page de l'encoche ne restent sous l'application.
    await expect(page.locator(".dock svg.progress")).toHaveCount(0);
    await expect(page.locator(".dock > .island > .body .notch")).toHaveCount(0);

    // Début du glissement : même surface, l'application reste, le bord est connu.
    await emitTauriEvent(page, "dock-state", {
      edge: "left",
      expanded: true,
      refused: false,
      gliding: true,
    });
    await expect(dock).toHaveAttribute("data-edge", "left");
    await expect(dock).toHaveAttribute("data-app", "true");
    await expect(page.locator(".app-surface")).toBeVisible();
    // Le fond de l'application devient peu à peu transparent ; la page de l'encoche reste dessous.
    await expect(page.locator(".app-bg")).toHaveClass(/fading/);
    await expect
      .poll(async () =>
        page.locator(".app-bg").evaluate((el) => Number(getComputedStyle(el).opacity)),
      )
      .toBeLessThan(0.9);
    await expect(page.locator(".dock .panel .tiles").first()).toBeHidden();

    // La fenêtre se réduit : la surface la suit sans retard.
    await page.setViewportSize({ width: 500, height: 700 });
    await expect.poll(async () => (await island.boundingBox())?.width).toBe(500);
    await expect.poll(async () => (await island.boundingBox())?.height).toBe(700);
    await page.screenshot({ path: "test-results/fermeture-surface.png" });

    // Fin du glissement : l'application s'efface, la page est sur la même surface.
    await page.setViewportSize({ width: 364, height: 656 });
    await emitTauriEvent(page, "dock-state", {
      edge: "left",
      expanded: true,
      refused: false,
      gliding: false,
    });
    await expect(page.locator(".app-surface")).toHaveCount(0);
    await expect(dock).not.toHaveAttribute("data-app");
    await expect(dock).toHaveAttribute("data-expanded", "true");
    await expect(page.locator(".panel")).toBeVisible();
    expect(await page.locator(".dock").count()).toBe(1);
  });
});
