import { expect, test } from "./fixtures";

// Forme de l'encoche : un seul tracé, épaules et coins bas arrondis (#225).
for (const edge of ["top", "left"] as const) {
  test.describe(`forme de l'encoche, bord ${edge}`, () => {
    test.use({ tauri: { dock_status: { edge, expanded: false } } });

    test("le fond noir suit le tracé, oreilles comprises", async ({ page }) => {
      await page.goto("/");
      const body = page.locator(".island .body");
      await expect(body).toBeVisible();

      const shape = await body.evaluate((el) => {
        const island = el.parentElement!.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return {
          clip: getComputedStyle(el).clipPath,
          outline: (el as HTMLElement).dataset.outline ?? "",
          island: { width: island.width, height: island.height },
          box: { width: box.width, height: box.height },
        };
      });

      expect(shape.clip).toContain("path(");
      expect(shape.outline).toMatch(/^M 0 0 C .* Z$/);
      // Le fond déborde des oreilles (10 px) de chaque côté, le long du bord.
      if (edge === "top") {
        expect(shape.box.width).toBe(shape.island.width + 20);
        expect(shape.box.height).toBe(shape.island.height);
      } else {
        expect(shape.box.height).toBe(shape.island.height + 20);
        expect(shape.box.width).toBe(shape.island.width);
      }
    });
  });
}
