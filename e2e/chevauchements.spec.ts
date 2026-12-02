import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { findOverlaps } from "./overlaps";

// Aucun élément ne sort de son conteneur ni ne couvre son voisin (#189), quelle que soit
// la taille de la fenêtre, la mise à l'échelle de Windows ou le thème.

/** Beaucoup de pages, dont des noms longs : la liste du rail doit défiler. */
function manyPages() {
  const config = defaultConfig();
  for (let i = 1; i <= 12; i++) {
    const name = i % 2 ? `Une page au nom très long ${i}` : `Page ${i}`;
    config.layout.pages.push({ id: `page-${i}`, name, tiles: [] });
  }
  return config;
}

for (const scale of [1, 1.25, 1.5]) {
  for (const [width, height] of [
    [1280, 800],
    [900, 560],
  ] as const) {
    test.describe(`${width} × ${height} à ${scale * 100} %`, () => {
      test.use({ viewport: { width, height }, deviceScaleFactor: scale });

      test("rien ne déborde, en lecture comme en édition", async ({ page }) => {
        await page.goto("/");
        await expect(page.getByRole("region", { name: "Horloge" })).toBeVisible();
        for (const theme of ["dark", "glass", "light"]) {
          await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
          expect(await findOverlaps(page), `thème ${theme}`).toEqual([]);
        }

        await page.getByRole("button", { name: "Modifier la disposition" }).click();
        await expect(page.getByRole("toolbar", { name: "Page Accueil" })).toBeVisible();
        expect(await findOverlaps(page), "mode édition").toEqual([]);
      });
    });
  }
}

test.describe("Rail avec plus de pages que de place", () => {
  test.use({
    viewport: { width: 900, height: 480 },
    deviceScaleFactor: 1.25,
    tauri: { settings_get: manyPages },
  });

  test("la page active est entière et la liste s'estompe au lieu d'être coupée", async ({
    page,
  }) => {
    await page.goto("/");
    const rail = page.getByRole("navigation", { name: "Pages" });
    const list = rail.getByRole("tablist", { name: "Pages de tuiles" });
    await expect(list).toHaveAttribute("data-fade-end");

    // Choisie au clavier, la dernière page défile dans la vue, pastille comprise.
    await rail.getByRole("tab", { name: "Accueil" }).focus();
    for (let i = 0; i < 13; i++) await page.keyboard.press("ArrowDown");
    const last = rail.getByRole("tab", { name: "Page 12" });
    await expect(last).toHaveAttribute("aria-selected", "true");
    await expect(list).toHaveAttribute("data-fade-start");

    await expect
      .poll(async () => {
        const [box, tab, pill] = await Promise.all([
          list.boundingBox(),
          last.boundingBox(),
          list.locator(".pill").boundingBox(),
        ]);
        if (!box || !tab || !pill) return "invisible";
        const inside = (b: typeof tab) => b.y >= box.y && b.y + b.height <= box.y + box.height;
        const aligned = Math.abs(pill.y - tab.y) < 0.5 && Math.abs(pill.height - tab.height) < 0.5;
        return inside(tab) && inside(pill) && aligned ? "ok" : { box, tab, pill };
      })
      .toBe("ok");
    expect(await findOverlaps(page)).toEqual([]);
  });
});
