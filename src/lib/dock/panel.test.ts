import { describe, expect, it } from "vitest";
import { PANEL_BAR, panelLayout } from "./panel";

describe("panelLayout", () => {
  it("prend la grille du format en haut et en bas, avec la bande de l'encoche", () => {
    const layout = panelLayout({ columns: 4, rows: 2 }, "top");
    expect(layout).toMatchObject({ columns: 4, rows: 2 });
    expect(layout.width).toBe(4 * 140 + 3 * 12 + 2 * 12);
    expect(layout.height).toBe(PANEL_BAR + 2 * 140 + 12 + 2 * 12);
    expect(panelLayout({ columns: 4, rows: 2 }, "bottom")).toEqual(layout);
  });

  it("met la bande de l'encoche sur le côté à gauche et à droite", () => {
    const layout = panelLayout({ columns: 2, rows: 4 }, "left");
    expect(layout.width).toBe(PANEL_BAR + 2 * 140 + 12 + 2 * 12);
    expect(layout.height).toBe(4 * 140 + 3 * 12 + 2 * 12);
    expect(panelLayout({ columns: 2, rows: 4 }, "right")).toEqual(layout);
  });

  it("ne dépasse pas l'écran", () => {
    // (800 - 12) / 152 = 5 colonnes au plus.
    const wide = panelLayout({ columns: 8, rows: 2 }, "top", 800);
    expect(wide).toMatchObject({ columns: 5, rows: 2 });
    expect(wide.width).toBeLessThanOrEqual(800);

    const tall = panelLayout({ columns: 2, rows: 6 }, "left", 1920, 700);
    expect(tall).toMatchObject({ columns: 2, rows: 4 });
    expect(tall.height).toBeLessThanOrEqual(700);
  });
});
