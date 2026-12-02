import { describe, expect, it } from "vitest";
import {
  cellsToPixels,
  cleanNotchCustom,
  notchBand,
  notchShape,
  pixelsToCells,
  tilesFit,
} from "./sizes";

describe("tilesFit", () => {
  it("range les tuiles dans le premier trou libre, comme le navigateur", () => {
    expect(tilesFit(["2x1", "2x1"], { columns: 4, rows: 1 })).toBe(true);
    expect(tilesFit(["2x1", "2x1", "1x1"], { columns: 4, rows: 1 })).toBe(false);
    // La petite tuile remplit le trou laissé à côté de la grande.
    expect(tilesFit(["1x1", "2x2", "1x1"], { columns: 3, rows: 2 })).toBe(true);
    expect(tilesFit([], { columns: 1, rows: 1 })).toBe(true);
  });

  it("range aussi les tailles personnalisées", () => {
    expect(tilesFit(["3x2", "1x1", "1x1"], { columns: 4, rows: 2 })).toBe(true);
    expect(tilesFit(["3x2", "1x1", "1x1", "1x1"], { columns: 4, rows: 2 })).toBe(false);
    expect(tilesFit(["1x3"], { columns: 4, rows: 2 })).toBe(false);
  });

  it("refuse une tuile plus grande que la grille", () => {
    expect(tilesFit(["2x2"], { columns: 4, rows: 1 })).toBe(false);
    expect(tilesFit(["2x1"], { columns: 1, rows: 4 })).toBe(false);
  });
});

describe("formats de l'encoche", () => {
  it("donne la bande du format, ou le format personnalisé dans ses bornes", () => {
    expect(notchBand("small")).toEqual({ columns: 4, rows: 1 });
    expect(notchBand("custom", { columns: 5, rows: 3 })).toEqual({ columns: 5, rows: 3 });
    expect(cleanNotchCustom({ columns: 40, rows: 0 })).toEqual({ columns: 10, rows: 1 });
    expect(cleanNotchCustom(undefined)).toEqual({ columns: 4, rows: 2 });
  });

  it("garde le même nombre de cases sur deux colonnes à gauche et à droite", () => {
    expect(notchShape({ columns: 4, rows: 1 }, false)).toEqual({ columns: 4, rows: 1 });
    expect(notchShape({ columns: 4, rows: 1 }, true)).toEqual({ columns: 2, rows: 2 });
    expect(notchShape({ columns: 5, rows: 1 }, true)).toEqual({ columns: 2, rows: 3 });
  });
});

describe("cases et pixels", () => {
  it("convertit dans les deux sens", () => {
    expect(cellsToPixels(4, 140, 12)).toBe(4 * 140 + 3 * 12 + 2 * 12);
    expect(pixelsToCells(cellsToPixels(4, 140, 12), 140, 12)).toBe(4);
    expect(pixelsToCells(cellsToPixels(4, 140, 12) - 1, 140, 12)).toBe(3);
    expect(pixelsToCells(10, 140, 12)).toBe(1);
  });
});
