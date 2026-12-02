import { describe, expect, it } from "vitest";
import { isPresetTileSize, parseTileSize, tileLook, tileSize, tileSpan } from "./types";

describe("tailles de tuile", () => {
  it("lit une taille en cases entières", () => {
    expect(parseTileSize("3x2")).toBe("3x2");
    expect(parseTileSize("12x1")).toBe("10x1");
    expect(parseTileSize("2.5x1")).toBeUndefined();
    expect(parseTileSize("0x1")).toBeUndefined();
    expect(parseTileSize("grande")).toBeUndefined();
  });

  it("passe d'une taille à ses colonnes et lignes, et inversement", () => {
    expect(tileSpan("3x2")).toEqual({ columns: 3, rows: 2 });
    expect(tileSize({ columns: 4, rows: 1 })).toBe("4x1");
  });

  it("reconnaît les tailles proposées d'office", () => {
    expect(isPresetTileSize("2x1")).toBe(true);
    expect(isPresetTileSize("3x1")).toBe(false);
  });

  it("affiche une taille personnalisée comme la taille proposée la plus proche", () => {
    expect(tileLook("1x3")).toBe("1x1");
    expect(tileLook("4x1")).toBe("2x1");
    expect(tileLook("3x3")).toBe("2x2");
    expect(tileLook("2x2")).toBe("2x2");
  });
});
