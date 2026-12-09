import { expect, test } from "./fixtures";

const THEMES = ["glass", "dark", "light"] as const;

/** Luminance relative WCAG d'une couleur `rgb(r g b / a)` mélangée sur un fond opaque. */
function contrastRatio(border: string, background: string): number {
  const parse = (value: string) => {
    const [r, g, b, a = 1] = value.match(/[\d.]+/g)!.map(Number);
    return { r, g, b, a };
  };
  const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
    const [R, G, B] = [r, g, b].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  };
  const fg = parse(border);
  const bg = parse(background);
  const mixed = {
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
  };
  const [l1, l2] = [luminance(mixed), luminance(bg)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Premier ancêtre au fond opaque (la tuile), sinon le fond du document. */
function readBackground(el: Element): string {
  let node: HTMLElement | null = el.parentElement;
  while (node) {
    const color = getComputedStyle(node).backgroundColor;
    if (!color.endsWith(", 0)") && color !== "transparent") return color;
    node = node.parentElement;
  }
  return getComputedStyle(document.body).backgroundColor;
}

test.describe("Case à cocher lisible dans chaque thème", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  for (const theme of THEMES) {
    test(`thème ${theme} : contour au contraste suffisant, coche visible`, async ({ page }) => {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const box = page
        .getByRole("region", { name: "Tâches à faire" })
        .getByRole("checkbox")
        .first();

      // Fond réel, une fois la transition de couleur du thème terminée.
      let previous = "";
      await expect
        .poll(
          async () => {
            const current = await box.evaluate(readBackground);
            const stable = current === previous;
            previous = current;
            return stable;
          },
          { intervals: [300], timeout: 5000 },
        )
        .toBe(true);
      const background = await box.evaluate(readBackground);
      const style = await box.evaluate((el) => getComputedStyle(el));
      expect(style.borderTopWidth).toBe("1px");
      expect(style.borderTopStyle).toBe("solid");
      // Contraste minimal de 3:1 pour un composant d'interface (WCAG 1.4.11).
      expect(
        contrastRatio(style.borderTopColor, background),
        `contour ${style.borderTopColor} sur ${background}`,
      ).toBeGreaterThanOrEqual(3);

      await box.check();
      const checked = await box.evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(checked).not.toBe(style.backgroundColor);
    });
  }
});
