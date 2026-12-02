import { expect, test } from "./fixtures";
import { emitTauriEvent, tauriCalls } from "./tauri-mock";

test.describe("Échap sur l'encoche ouverte", () => {
  test.use({ tauri: { dock_status: { edge: "top", expanded: true } } });

  test("replie le panneau tout de suite", async ({ page }) => {
    await page.goto("/");
    const clock = page.getByRole("region", { name: "Horloge" });
    await expect(clock).toBeVisible();

    await page.keyboard.press("Escape");
    await expect.poll(async () => (await tauriCalls(page, "dock_collapse")).length).toBe(1);

    // Le Rust replie le panneau et prévient l'interface.
    await emitTauriEvent(page, "dock-state", { edge: "top", expanded: false, refused: false });
    await expect(page.locator(".dock")).not.toHaveAttribute("data-expanded");
    await expect(page.locator(".panel")).toHaveAttribute("aria-hidden", "true");

    // Replié, Échap ne demande plus rien.
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);
    expect(await tauriCalls(page, "dock_collapse")).toHaveLength(1);
  });
});
