import { describe, expect, it } from "vitest";
import { clampRefreshMinutes } from "./refresh";

describe("clampRefreshMinutes", () => {
  it("prend la valeur par défaut du module si le délai est illisible", () => {
    expect(clampRefreshMinutes(undefined, 5)).toBe(5);
    expect(clampRefreshMinutes(Number.NaN, 2)).toBe(2);
    expect(clampRefreshMinutes(0, 2)).toBe(2);
  });

  it("garde le délai entre 1 et 60 minutes, arrondi", () => {
    expect(clampRefreshMinutes(0.2, 5)).toBe(1);
    expect(clampRefreshMinutes(500, 5)).toBe(60);
    expect(clampRefreshMinutes(2.4, 5)).toBe(2);
  });
});
