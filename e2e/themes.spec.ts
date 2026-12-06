import { DEFAULT_APPEARANCE } from "../src/lib/appearance";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";
import { findOverlaps } from "./overlaps";

// Chaque thème (Verre macOS, Sombre, Clair) affiche l'accueil complet, sans chevauchement,
// et les réglages d'apparence. Les captures sont jointes au rapport pour une relecture
// visuelle (clair et sombre), sans comparaison pixel à pixel (rendu différent Windows / Linux).

const themes = [
  { theme: "glass", scheme: "dark" },
  { theme: "dark", scheme: "dark" },
  { theme: "light", scheme: "light" },
] as const;

for (const { theme, scheme } of themes) {
  test.describe(`Thème ${theme}`, () => {
    test.use({
      tauri: {
        settings_get: (() => {
          const config = defaultConfig();
          config.appearance = { ...DEFAULT_APPEARANCE, theme };
          return config;
        })(),
      },
    });

    test("affiche l'accueil complet sans chevauchement", async ({ page, pageErrors }, testInfo) => {
      await page.goto("/");

      const html = page.locator("html");
      await expect(html).toHaveAttribute("data-theme", theme);
      await expect(html).toHaveAttribute("data-scheme", scheme);
      for (const title of ["Horloge", "Météo", "Claude", "Gmail", "Musique", "GitHub"]) {
        await expect(page.getByRole("region", { name: title })).toBeVisible();
      }
      expect(await findOverlaps(page)).toEqual([]);

      await testInfo.attach(`accueil-${theme}`, {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      expect(pageErrors).toEqual([]);
    });

    test("affiche les réglages d'apparence avec le thème choisi", async ({
      page,
      pageErrors,
    }, testInfo) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
      await page.getByRole("button", { name: "Apparence" }).click();

      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("radiogroup", { name: "Thème" })).toBeVisible();
      await testInfo.attach(`apparence-${theme}`, {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      expect(pageErrors).toEqual([]);
    });
  });
}
