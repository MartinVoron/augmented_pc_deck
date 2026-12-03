import { describe, expect, it } from "vitest";
import { pushSample } from ".";

describe("pushSample", () => {
  it("ajoute la mesure à la fin", () => {
    expect(pushSample([1, 2], 3, 5)).toEqual([1, 2, 3]);
  });

  it("garde seulement les dernières mesures", () => {
    expect(pushSample([1, 2, 3], 4, 3)).toEqual([2, 3, 4]);
  });
});
