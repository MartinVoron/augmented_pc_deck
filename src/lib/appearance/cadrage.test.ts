import { describe, expect, it } from "vitest";
import { sanitizeMediaFocus } from "./index";

describe("cadrage du média de l'encoche", () => {
  it("ignore le cadrage par défaut", () => {
    expect(sanitizeMediaFocus({ x: 50, y: 50, zoom: 100 })).toBeUndefined();
    expect(sanitizeMediaFocus(undefined)).toBeUndefined();
  });

  it("borne la position et le zoom, et arrondit", () => {
    expect(sanitizeMediaFocus({ x: -4, y: 120.6, zoom: 500 })).toEqual({ x: 0, y: 100, zoom: 300 });
    expect(sanitizeMediaFocus({ x: "a", y: 30, zoom: 20 })).toEqual({ x: 50, y: 30, zoom: 100 });
  });
});
