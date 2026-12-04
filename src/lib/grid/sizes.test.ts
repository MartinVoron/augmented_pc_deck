import { describe, expect, it } from "vitest";
import {
  autoColumns,
  cellsToPixels,
  cellUnit,
  cleanNotchCustom,
  notchBand,
  notchShape,
  pixelsToCells,
  tilesFit,
} from "./sizes";

describe("tilesFit", () => {
  it("range les tuiles dans le premier trou libre, comme le navigateur", () => {
    expect(tilesFit(["8x4", "8x4"], { columns: 16, rows: 4 })).toBe(true);
    expect(tilesFit(["8x4", "8x4", "4x4"], { columns: 16, rows: 4 })).toBe(false);
    // La petite tuile remplit le trou laissé à côté de la grande.
    expect(tilesFit(["4x4", "8x8", "4x4"], { columns: 12, rows: 8 })).toBe(true);
    expect(tilesFit([], { columns: 4, rows: 4 })).toBe(true);
  });

  it("range aussi les tailles personnalisées", () => {
    expect(tilesFit(["12x4", "4x4", "4x4"], { columns: 16, rows: 8 })).toBe(true);
    expect(tilesFit(["8x4", "4x4", "4x4"], { columns: 8, rows: 4 })).toBe(false);
    expect(tilesFit(["4x12"], { columns: 16, rows: 8 })).toBe(false);
  });

  it("refuse une tuile plus grande que la grille", () => {
    expect(tilesFit(["32x16"], { columns: 16, rows: 4 })).toBe(false);
    expect(tilesFit(["8x4"], { columns: 4, rows: 16 })).toBe(false);
  });
});

describe("formats de l'encoche", () => {
  it("donne la bande du format, ou le format personnalisé dans ses bornes", () => {
    expect(notchBand("small")).toEqual({ columns: 16, rows: 4 });
    expect(notchBand("custom", { columns: 20, rows: 12 })).toEqual({ columns: 20, rows: 12 });
    expect(cleanNotchCustom({ columns: 400, rows: 0 })).toEqual({ columns: 40, rows: 4 });
    expect(cleanNotchCustom(undefined)).toEqual({ columns: 16, rows: 8 });
  });

  it("garde le même nombre de cases sur deux colonnes à gauche et à droite", () => {
    expect(notchShape({ columns: 16, rows: 4 }, false)).toEqual({ columns: 16, rows: 4 });
    expect(notchShape({ columns: 16, rows: 4 }, true)).toEqual({ columns: 8, rows: 8 });
    expect(notchShape({ columns: 20, rows: 4 }, true)).toEqual({ columns: 8, rows: 12 });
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

describe("grille à quatre cases par côté", () => {
  it("une case de 26 px et un écart de 12 px font une tuile 1×1 de 140 px", () => {
    expect(cellUnit(140, 12)).toBe(26);
    expect(cellsToPixels(4, cellUnit(140, 12), 12)).toBe(cellsToPixels(1, 140, 12));
  });

  it("compte quatre cases par ancienne colonne de tuile", () => {
    // Une colonne de tuile : 4 × 26 + 3 × 12 = 140 px, et 12 px d'écart.
    expect(autoColumns(1000, 26, 12)).toBe(4 * Math.floor((1000 - 12) / 152));
    expect(autoColumns(1000, 26, 12)).toBe(24);
    // Au moins deux colonnes de tuile, même sur un petit écran.
    expect(autoColumns(100, 26, 12)).toBe(8);
  });
});
