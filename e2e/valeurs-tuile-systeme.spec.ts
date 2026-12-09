// Les valeurs de la tuile « Processeur et mémoire » restent entièrement lisibles (#394) :
// aucune ne déborde de la tuile, à toutes les tailles prises en charge.

import type { TileSize } from "../src/lib/grid/types";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

const SIZES: TileSize[] = ["4x4", "8x4", "12x4", "4x8", "8x8"];

function onePageWithSystemTile(size: TileSize) {
  const config = defaultConfig();
  config.layout.pages = [
    {
      id: "processes",
      name: "Processeur et mémoire",
      home: true,
      tiles: [{ id: "processes-1", kind: "processes", title: "Processeur et mémoire", size }],
    },
  ];
  return config;
}

const THEMES = ["dark", "glass", "light"] as const;

for (const theme of THEMES)
  for (const size of SIZES) {
    test.describe(`Tuile système ${size} (${theme})`, () => {
      test.use({ tauri: { settings_get: onePageWithSystemTile(size) } });

      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/");
        await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      });

      test("chaque mesure est affichée, aucune n'est masquée", async ({ page }) => {
        const tile = page.getByRole("region", { name: "Processeur et mémoire" });
        await expect(tile.getByRole("meter", { name: "Mémoire" })).toBeVisible();
        const hidden = await tile.locator("[role=meter]").evaluateAll((ms) =>
          ms
            .filter((m) => {
              const r = m.getBoundingClientRect();
              return r.width === 0 || r.height === 0;
            })
            .map((m) => m.getAttribute("aria-label")),
        );
        expect(hidden).toEqual([]);
      });

      test("aucune valeur n'est coupée", async ({ page }) => {
        const tile = page.getByRole("region", { name: "Processeur et mémoire" });
        await expect(tile.getByRole("meter", { name: "Mémoire" })).toBeVisible();

        const cut = await tile.evaluate((el) =>
          Array.from(el.querySelectorAll<HTMLElement>(".detail"))
            .filter((d) => {
              const box = d.getBoundingClientRect();
              const usage = d.closest(".usage")!.getBoundingClientRect();
              return (
                box.right > usage.right + 0.5 || box.right > el.getBoundingClientRect().right + 0.5
              );
            })
            .map((d) => d.textContent),
        );
        expect(cut).toEqual([]);
      });

      test("la grille tient dans la tuile", async ({ page }) => {
        const tile = page.getByRole("region", { name: "Processeur et mémoire" });
        const overflow = await tile.evaluate((el) => {
          const usage = el.querySelector<HTMLElement>(".usage")!;
          return usage.scrollWidth - usage.clientWidth;
        });
        expect(overflow).toBeLessThanOrEqual(0.5);
      });

      test("aucun libellé n'est tronqué", async ({ page }) => {
        const tile = page.getByRole("region", { name: "Processeur et mémoire" });
        const truncated = await tile.evaluate((el) =>
          Array.from(el.querySelectorAll<HTMLElement>(".label"))
            .filter((l) => l.scrollWidth > l.clientWidth)
            .map((l) => l.textContent),
        );
        expect(truncated).toEqual([]);
      });

      test("le libellé ne recouvre jamais la valeur", async ({ page }) => {
        const tile = page.getByRole("region", { name: "Processeur et mémoire" });
        const overlaps = await tile.evaluate(
          (el) =>
            Array.from(el.querySelectorAll<HTMLElement>(".row")).filter((row) => {
              const label = row.querySelector(".label")!.getBoundingClientRect();
              const detail = row.querySelector(".detail")!.getBoundingClientRect();
              return label.right > detail.left + 0.5 && label.left < detail.right;
            }).length,
        );
        expect(overlaps).toBe(0);
      });
    });
  }

// Largeurs juste au-dessus du seuil de la disposition étroite (240 px) : la valeur complète
// « utilisé / total » doit tenir sans déborder.
test.describe("Juste au-dessus du seuil étroit", () => {
  test.use({ tauri: { settings_get: onePageWithSystemTile("8x4") } });

  for (const width of [241, 260, 300]) {
    test(`valeurs complètes sans débordement à ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/");
      const tile = page.getByRole("region", { name: "Processeur et mémoire" });
      await expect(tile.getByRole("meter", { name: "Mémoire" })).toBeVisible();
      const overflow = await tile.evaluate((el, w) => {
        const content = el.querySelector<HTMLElement>(".usage")!.closest<HTMLElement>(".content")!;
        content.style.width = `${w}px`;
        const usage = el.querySelector<HTMLElement>(".usage")!;
        return usage.scrollWidth - usage.clientWidth;
      }, width);
      expect(overflow).toBeLessThanOrEqual(0.5);
      expect(
        await tile.evaluate(
          (el) =>
            el.querySelector<HTMLElement>(".usage")!.closest<HTMLElement>(".content")!.clientWidth,
        ),
      ).toBe(width);
    });
  }
});
