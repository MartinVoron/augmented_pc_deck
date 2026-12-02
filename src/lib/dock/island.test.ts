import { describe, expect, it } from "vitest";
import { BOUNCE_ROOM, NOTCH_DEPTH, NOTCH_EAR, NOTCH_LENGTH } from ".";
import { CORNER_MAX, foldedSize, notchPath, openSize, windowForPanel } from "./island";

describe("géométrie de l'encoche", () => {
  it("laisse la place des oreilles dans la fenêtre repliée", () => {
    expect(foldedSize("top")).toEqual({
      width: NOTCH_LENGTH - 2 * NOTCH_EAR,
      height: NOTCH_DEPTH,
    });
    expect(foldedSize("right")).toEqual({
      width: NOTCH_DEPTH,
      height: NOTCH_LENGTH - 2 * NOTCH_EAR,
    });
    expect(foldedSize("bottom", 300).width).toBe(300 - 2 * NOTCH_EAR);
  });

  it("retrouve le panneau dans la fenêtre demandée au Rust", () => {
    const panel = { width: 640, height: 360 };
    for (const edge of ["top", "bottom", "left", "right"] as const) {
      expect(openSize(edge, windowForPanel(edge, panel))).toEqual(panel);
    }
    expect(windowForPanel("top", panel)).toEqual({
      width: 640 + 2 * NOTCH_EAR + BOUNCE_ROOM,
      height: 360 + BOUNCE_ROOM,
    });
  });

  it("ne rapetisse jamais sous l'encoche repliée", () => {
    expect(openSize("top", { width: 50, height: 10 })).toEqual(foldedSize("top"));
  });
});

describe("notchPath", () => {
  /** Nombres du tracé, dans l'ordre. */
  const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

  it("part du bord de l'écran et y revient, oreilles comprises", () => {
    const size = foldedSize("top");
    const d = notchPath("top", size);
    expect(d.startsWith("M 0 0 C")).toBe(true);
    expect(d.endsWith(`${size.width + 2 * NOTCH_EAR} 0 Z`)).toBe(true);
    const values = numbers(d);
    const ys = values.filter((_, i) => i % 2 === 1);
    expect(Math.max(...ys)).toBe(NOTCH_DEPTH);
    expect(Math.min(...ys)).toBe(0);
  });

  it("n'a que des courbes et des droites, sans arc : facile à suivre d'un trait", () => {
    const d = notchPath("top", { width: 600, height: 400 });
    expect(d).not.toMatch(/[AQ]/);
    expect(d.match(/C/g)).toHaveLength(4);
  });

  it("repliée, chaque côté est un seul S : épaule puis coin, sans flanc droit", () => {
    const values = numbers(notchPath("top", foldedSize("top")));
    // L'épaule finit à l'oreille, à mi-profondeur ; le coin repart du même point.
    expect(values.slice(6, 8)).toEqual([NOTCH_EAR, NOTCH_DEPTH / 2]);
    expect(values.slice(8, 10)).toEqual([NOTCH_EAR, NOTCH_DEPTH / 2]);
    // Le coin se couche sur le fond une oreille plus loin.
    expect(values.slice(14, 16)).toEqual([2 * NOTCH_EAR, NOTCH_DEPTH]);
  });

  it("ouverte, un flanc droit sépare l'épaule du coin, creusé jusqu'à CORNER_MAX", () => {
    const values = numbers(notchPath("top", { width: 600, height: 400 }));
    expect(values.slice(6, 8)).toEqual([NOTCH_EAR, NOTCH_DEPTH / 2]);
    expect(values.slice(8, 10)).toEqual([NOTCH_EAR, 400 - CORNER_MAX]);
  });

  it("se retourne selon le bord", () => {
    const size = foldedSize("left");
    const left = numbers(notchPath("left", size));
    const right = numbers(notchPath("right", size));
    // Même tracé, en miroir : x devient profondeur - x.
    left.forEach((value, i) => {
      expect(i % 2 === 0 ? NOTCH_DEPTH - right[i] : right[i]).toBeCloseTo(value);
    });
    const bottom = numbers(notchPath("bottom", foldedSize("bottom")));
    expect(bottom.slice(0, 2)).toEqual([0, NOTCH_DEPTH]);
  });
});
