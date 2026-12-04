import { describe, expect, it } from "vitest";
import { PANEL_BAR, panelLayout } from "./panel";

describe("panelLayout", () => {
  it("prend la grille du format en haut et en bas, avec la bande de l'encoche", () => {
    const layout = panelLayout({ columns: 16, rows: 8 }, "top");
    expect(layout).toMatchObject({ columns: 16, rows: 8 });
    expect(layout.width).toBe(4 * 140 + 3 * 12 + 2 * 12);
    expect(layout.height).toBe(PANEL_BAR + 2 * 140 + 12 + 2 * 12);
    expect(panelLayout({ columns: 16, rows: 8 }, "bottom")).toEqual(layout);
  });

  it("met la bande de l'encoche sur le côté à gauche et à droite", () => {
    const layout = panelLayout({ columns: 8, rows: 16 }, "left");
    expect(layout.width).toBe(PANEL_BAR + 2 * 140 + 12 + 2 * 12);
    expect(layout.height).toBe(4 * 140 + 3 * 12 + 2 * 12);
    expect(panelLayout({ columns: 8, rows: 16 }, "right")).toEqual(layout);
  });

  it("ne dépasse pas l'écran", () => {
    // (800 - 12) / 38 = 20 colonnes au plus (une case de 26 px et un écart de 12 px).
    const wide = panelLayout({ columns: 32, rows: 8 }, "top", 800);
    expect(wide).toMatchObject({ columns: 20, rows: 8 });
    expect(wide.width).toBeLessThanOrEqual(800);

    // 18 cases de haut tiennent dans 700 px ; 19 non.
    const tall = panelLayout({ columns: 8, rows: 24 }, "left", 1920, 700);
    expect(tall).toMatchObject({ columns: 8, rows: 18 });
    expect(tall.height).toBeLessThanOrEqual(700);
  });
});
