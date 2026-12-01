import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Propriétés animées par les animations en cours d'un élément. */
function animatedProperties(page: Page, selector: string) {
  return page.evaluate((selector) => {
    const element = document.querySelector(selector);
    if (!element) return null;
    return element
      .getAnimations()
      .flatMap((animation) =>
        (animation.effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame)),
      )
      .filter((key) => !["offset", "easing", "composite", "computedOffset"].includes(key));
  }, selector);
}

test.describe("Mouvement Ressort", () => {
  test("les tuiles arrivent en cascade quand on change de page", async ({ page }) => {
    await page.goto("/");
    // La page Travail est vide : on y passe, puis on revient à l'accueil.
    await page.getByRole("tab", { name: "Travail" }).click();
    await expect(page.locator(".tile")).toHaveCount(0);
    await page.getByRole("tab", { name: "Accueil" }).click();
    await expect(page.locator(".tile").nth(1)).toBeVisible();

    const delays = await page
      .locator(".tile")
      .evaluateAll((tiles) => tiles.map((tile) => getComputedStyle(tile).animationDelay));
    expect(delays[0]).toBe("0s");
    expect(delays[1]).toBe("0.02s");
    const names = await page
      .locator(".tile")
      .first()
      .evaluate((tile) => getComputedStyle(tile).animationName);
    expect(names).toBe("enter-rise");
  });

  test("une fenêtre naît du bouton qui l'ouvre, en position et échelle seulement", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page.getByRole("button", { name: "Nouvelle page" }).click();

    const properties = await animatedProperties(page, '[role="dialog"]');
    expect(properties).toContain("transform");
    expect(properties).not.toContain("width");
    expect(properties).not.toContain("height");
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("la pastille du rail glisse vers la page choisie", async ({ page }) => {
    await page.goto("/");
    const pill = page.locator(".rail .pill");
    await expect(pill).toHaveAttribute("data-ready", /.*/);
    const before = await pill.boundingBox();
    await page.getByRole("tab", { name: "Travail" }).click();
    const tab = await page.getByRole("tab", { name: "Travail" }).boundingBox();

    await expect
      .poll(async () => Math.round((await pill.boundingBox())?.y ?? 0))
      .toBe(Math.round(tab?.y ?? -1));
    expect(before?.y).toBeLessThan(tab?.y ?? 0);
    await expect(pill).toHaveCSS("transition-property", "transform");
  });
});

test.describe("Mouvement réduit", () => {
  test.use({ reducedMotion: "reduce" });

  test("les tuiles et les fenêtres ne font qu'un fondu", async ({ page }) => {
    await page.goto("/");
    const name = await page
      .locator(".tile")
      .first()
      .evaluate((tile) => getComputedStyle(tile).animationName);
    expect(name).toBe("enter-fade");

    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page.getByRole("button", { name: "Nouvelle page" }).click();
    const properties = await animatedProperties(page, '[role="dialog"]');
    expect(properties).toEqual(expect.arrayContaining(["opacity"]));
    expect(properties).not.toContain("transform");
  });

  test("une tuile survolée ne bouge pas", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Horloge" });
    await tile.hover();
    await page.waitForTimeout(300);
    const shift = await tile.evaluate(
      (element) => new DOMMatrix(getComputedStyle(element).transform).f,
    );
    expect(shift).toBe(0);
  });
});
