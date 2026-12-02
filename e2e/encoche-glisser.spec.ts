// Glisser l'encoche vers un autre bord de l'écran (issue #192).
import { expect, test } from "./fixtures";
import { savedConfig, tauriCalls } from "./tauri-mock";

test.describe("Glisser l'encoche", () => {
  test.use({ tauri: { dock_status: { edge: "top", expanded: true } } });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    // L'écran a la taille de la fenêtre : la fenêtre ancrée en haut le couvre.
    await page.addInitScript(() => {
      Object.defineProperty(screen, "availWidth", { get: () => 1280 });
      Object.defineProperty(screen, "availHeight", { get: () => 720 });
    });
    await page.goto("/");
  });

  async function grabNotch(page: import("@playwright/test").Page) {
    const notch = page.getByRole("button", { name: "Ouvrir l'application" });
    await expect(notch).toBeVisible();
    const box = await notch.boundingBox();
    if (!box) throw new Error("encoche invisible");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    return notch;
  }

  test("lâchée contre le bord gauche, elle s'y ancre sans ouvrir l'application", async ({
    page,
  }) => {
    const notch = await grabNotch(page);
    await page.mouse.move(400, 300, { steps: 5 });
    await page.mouse.move(6, 360, { steps: 5 });

    // Pendant le glisser : le panneau reste ouvert, une flèche montre le bord visé.
    await expect(notch).toHaveAttribute("data-dragging", "");
    await expect(notch.locator('[data-aim="left"]')).toBeVisible();
    expect((await tauriCalls(page, "dock_hold")).map((c) => c.args)).toEqual([{ held: true }]);

    await page.mouse.up();

    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("left");
    expect((await tauriCalls(page, "dock_hold")).map((c) => c.args)).toEqual([
      { held: true },
      { held: false },
    ]);
    // Le clic qui suit le glisser n'a pas détaché la fenêtre.
    await page.waitForTimeout(200);
    expect((await savedConfig(page))?.window.dock).toBe("left");
    await expect(notch.locator("[data-aim]")).toHaveCount(0);
  });

  test("lâchée en bas, elle va en bas ; près du haut, elle reste", async ({ page }) => {
    await grabNotch(page);
    await page.mouse.move(900, 40, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    // Glissée le long du haut : rien ne change, et ce n'est pas un clic.
    expect(await savedConfig(page)).toBeUndefined();

    await grabNotch(page);
    await page.mouse.move(640, 700, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("bottom");
  });

  test("un clic sans glisser ouvre toujours l'application", async ({ page }) => {
    await grabNotch(page);
    await page.mouse.up();
    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("none");
    expect(await tauriCalls(page, "dock_hold")).toEqual([]);
  });
});
