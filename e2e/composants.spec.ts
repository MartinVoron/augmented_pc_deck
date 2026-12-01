import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Décalage vertical (en px) appliqué par `transform` à un élément. */
function shiftY(locator: Locator) {
  return locator.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).f);
}

test.describe("Touches en relief", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("une touche s'enfonce de 2 px pendant le clic", async ({ page }) => {
    const key = page.getByRole("button", { name: "Voir les processus" });
    await expect(key).toHaveClass(/\bkey\b/);
    expect(await shiftY(key)).toBe(0);

    await key.hover();
    await page.mouse.down();
    await expect.poll(() => shiftY(key)).toBe(2);
    await page.mouse.up();
    await expect.poll(() => shiftY(key)).toBe(0);
  });

  test("une case cochée allume sa coche", async ({ page }) => {
    const todos = page.getByRole("region", { name: "Tâches à faire" });
    const box = todos.getByRole("checkbox").first();
    const check = () =>
      box.evaluate((element) => new DOMMatrix(getComputedStyle(element, "::after").transform).a);

    await expect(box).not.toBeChecked();
    expect(await check()).toBe(0);
    await box.check();
    await expect.poll(check).toBeGreaterThan(0.5);
  });

  test("une jauge remplit sa rainure d'une lueur d'accent", async ({ page }) => {
    const meter = page.getByRole("meter", { name: "Processeur" });
    await expect(meter).toHaveClass(/\bgroove\b/);
    const glow = meter.locator(".glow");
    // Le remplissage se fait par l'échelle : on mesure la taille affichée.
    const ratio = await glow.evaluate(
      (element) =>
        element.getBoundingClientRect().width /
        (element.parentElement?.getBoundingClientRect().width ?? 1),
    );
    expect(ratio).toBeGreaterThan(0.1);
    expect(ratio).toBeLessThan(0.5);
    const shadow = await glow.evaluate((element) => getComputedStyle(element).boxShadow);
    expect(shadow).not.toBe("none");
  });

  test("un interrupteur activé s'allume en accent", async ({ page }) => {
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    const toggle = page.getByRole("switch", { name: "Toujours au premier plan" });
    const background = () =>
      toggle.evaluate((element) => getComputedStyle(element).backgroundColor);
    const accent = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--color-accent)";
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });

    expect(await background()).not.toBe(accent);
    await toggle.click();
    await expect.poll(background).toBe(accent);
  });
});

test.describe("Chiffres géants", () => {
  test("l'horloge utilise la police embarquée, à chiffres de largeur fixe", async ({ page }) => {
    await page.goto("/");
    const time = page.getByRole("region", { name: "Horloge" }).locator("time");
    await expect(time).toHaveCSS("font-family", /Barlow Condensed/);
    await expect
      .poll(() => page.evaluate(() => document.fonts.check("600 16px 'Barlow Condensed'")))
      .toBe(true);

    // « 11:11 » et « 00:00 » ont la même largeur : l'heure ne « danse » pas.
    const widths = await time.evaluate((element) =>
      ["11:11", "00:00"].map((text) => {
        const copy = element.cloneNode() as HTMLElement;
        copy.textContent = text;
        element.after(copy);
        const width = copy.getBoundingClientRect().width;
        copy.remove();
        return width;
      }),
    );
    expect(widths[0]).toBeCloseTo(widths[1], 1);
  });
});
