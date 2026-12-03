import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

/** Position et taille d'un élément affiché. */
async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("élément invisible");
  return found;
}

test.describe("Rail des pages", () => {
  for (const theme of ["glass", "dark", "light"]) {
    test(`thème ${theme} : les ronds de fenêtre restent pleins au survol`, async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);

      for (const name of [/Revenir en encoche/, /Fermer/]) {
        const dot = page.getByRole("button", { name });
        await dot.hover();
        // Aucun symbole (croix, moins, plus) n'apparaît dans le rond.
        await expect(dot.locator("*")).toHaveCount(0);
        await expect(dot).toHaveText("");
      }
    });
  }

  test("fenêtre normale : rail à gauche, boutons de fenêtre en haut à droite", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 760 });
    await page.goto("/");

    const rail = await box(page.getByRole("navigation", { name: "Pages" }));
    const tiles = await box(page.getByRole("region", { name: "Horloge" }));
    const close = await box(page.getByRole("button", { name: /Fermer/ }));
    const notch = await box(page.getByRole("button", { name: /Revenir en encoche/ }));

    // Le rail est à gauche des tuiles, sur presque toute la hauteur.
    expect(rail.x).toBeLessThan(24);
    expect(rail.x + rail.width).toBeLessThanOrEqual(tiles.x);
    expect(rail.height).toBeGreaterThan(600);
    // Les ronds sont en haut à droite, le rouge dans le coin ; le rail monte jusqu'en haut.
    expect(close.y).toBeLessThan(24);
    expect(close.x + close.width).toBeGreaterThan(1200 - 32);
    expect(notch.x).toBeLessThan(close.x);
    expect(rail.y).toBeLessThan(24);
    expect(notch.x).toBeGreaterThan(rail.x + rail.width);
  });

  test("les boutons du rail gardent leurs actions", async ({ page }) => {
    await page.goto("/");
    const rail = page.getByRole("navigation", { name: "Pages" });

    await rail.getByRole("tab", { name: "Travail" }).click();
    await expect(rail.getByRole("tab", { name: "Travail" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("ArrowUp");
    await expect(rail.getByRole("tab", { name: "Accueil" })).toBeFocused();

    await rail.getByRole("button", { name: "Modifier la disposition" }).click();
    await expect(rail.getByRole("button", { name: "Terminé" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(rail.getByRole("button", { name: "Nouvelle page" })).toBeVisible();
    await expect(page.getByRole("toolbar", { name: "Page Accueil" })).toBeVisible();
    await rail.getByRole("button", { name: "Terminé" }).click();

    await rail.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await expect(page.getByRole("heading", { name: "Paramètres", level: 1 })).toBeVisible();
  });
});

for (const edge of ["top", "bottom", "left", "right"] as const) {
  test.describe(`Encoche ${edge}`, () => {
    test.use({ tauri: { dock_status: { edge, expanded: true } } });

    test("au survol, seule la page de l'encoche s'affiche, sans rail", async ({ page }) => {
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.goto("/");

      // Page de l'encoche de départ : l'horloge et la musique, rien de l'écran d'accueil.
      await expect(page.getByRole("region", { name: "Musique" })).toBeVisible();
      await expect(page.getByRole("region", { name: "Horloge" })).toBeVisible();
      await expect(page.getByRole("region")).toHaveCount(2);
      await expect(page.getByRole("navigation", { name: "Pages" })).toHaveCount(0);
      await expect(page.getByRole("tab")).toHaveCount(0);

      // L'encoche reste collée au bord de l'écran, à sa taille repliée, les tuiles à côté.
      await expect(page.getByRole("button", { name: /Détacher/ })).toHaveCount(0);
      const notch = page.getByRole("button", { name: "Ouvrir l'application" });
      await expect(notch).toBeVisible();
      // Le ressort de l'encoche s'arrête avant de mesurer.
      await page.waitForTimeout(800);
      const band = await box(notch);
      const viewport = page.viewportSize()!;
      if (edge === "top") expect(band.y).toBe(0);
      if (edge === "bottom") expect(band.y + band.height).toBe(viewport.height);
      if (edge === "left") expect(band.x).toBe(0);
      if (edge === "right") expect(band.x + band.width).toBe(viewport.width);
      const tiles = await box(page.getByRole("region", { name: "Horloge" }));

      if (edge === "top") expect(band.y + band.height).toBeLessThanOrEqual(tiles.y);
      if (edge === "bottom") expect(band.y).toBeGreaterThanOrEqual(tiles.y + tiles.height);
      if (edge === "left") expect(band.x + band.width).toBeLessThanOrEqual(tiles.x);
      if (edge === "right") expect(band.x).toBeGreaterThanOrEqual(tiles.x + tiles.width);
    });
  });
}

test.describe("Encoche ouverte", () => {
  test.use({ tauri: { dock_status: { edge: "top", expanded: true } } });

  test("un clic sur l'encoche ouvre l'application, sans animation", async ({ page }) => {
    await page.goto("/");
    const notch = page.getByRole("button", { name: "Ouvrir l'application" });
    await expect(notch).toBeVisible();
    await page.waitForTimeout(800);

    // Ni ressort, ni enfoncement : l'encoche ne bouge pas quand on appuie dessus.
    const before = await box(notch);
    await notch.hover();
    await page.mouse.down();
    const style = await notch.evaluate((el) => {
      const css = getComputedStyle(el);
      return {
        transform: css.transform,
        animation: css.animationName,
        transition: css.transitionDuration,
      };
    });
    expect(style).toEqual({ transform: "none", animation: "none", transition: "0s" });
    expect(await box(notch)).toEqual(before);
    await page.mouse.up();

    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("none");
  });

  test("s'ouvre aussi au clavier", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir l'application" }).focus();
    await page.keyboard.press("Enter");

    await expect.poll(async () => (await savedConfig(page))?.window.dock).toBe("none");
  });
});

test.describe("Page de l'encoche", () => {
  test("se garnit depuis la fenêtre normale", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Page notch" }).click();
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    // Le panneau Petit (4 × 1 cases) est plein : on fait de la place.
    await page.getByRole("button", { name: "Supprimer Musique" }).click();
    await page
      .getByRole("combobox", { name: "Module de la nouvelle tuile" })
      .selectOption("timers");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page.getByRole("button", { name: "Terminé" }).click();

    await expect(page.getByRole("region", { name: "Minuteurs" })).toBeVisible();
    await expect(page.getByRole("region")).toHaveCount(2);
  });
});
