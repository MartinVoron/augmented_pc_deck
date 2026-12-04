import { describe, expect, it } from "vitest";
import { isPresetTileSize, parseTileSize, tileLook, tileSize, tileSpan } from "./types";

describe("tailles de tuile", () => {
  it("lit une taille en cases entières, dans les bornes", () => {
    expect(parseTileSize("12x8")).toBe("12x8");
    expect(parseTileSize("120x1")).toBe("40x4");
    expect(parseTileSize("2.5x1")).toBeUndefined();
    expect(parseTileSize("0x1")).toBeUndefined();
    expect(parseTileSize("grande")).toBeUndefined();
  });

  it("passe d'une taille à ses colonnes et lignes, et inversement", () => {
    expect(tileSpan("12x8")).toEqual({ columns: 12, rows: 8 });
    expect(tileSize({ columns: 4, rows: 4 })).toBe("4x4");
  });

  it("reconnaît les tailles proposées d'office", () => {
    expect(isPresetTileSize("8x4")).toBe(true);
    expect(isPresetTileSize("12x4")).toBe(false);
  });

  it("affiche une taille personnalisée comme la taille proposée la plus proche", () => {
    expect(tileLook("4x12")).toBe("1x1");
    expect(tileLook("12x4")).toBe("2x1");
    expect(tileLook("12x12")).toBe("2x2");
    expect(tileLook("8x8")).toBe("2x2");
  });
});
