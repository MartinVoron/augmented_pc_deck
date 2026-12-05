import { describe, expect, it } from "vitest";
import { formatLatency, formatRate, rateBetween, scaleLatency, scaleToPeak } from ".";

describe("rateBetween", () => {
  it("calcule le débit entre deux compteurs", () => {
    expect(rateBetween(1000, 3000, 2)).toBe(1000);
  });

  it("ne donne rien sans intervalle ni compteur qui progresse", () => {
    expect(rateBetween(1000, 2000, 0)).toBeNull();
    expect(rateBetween(5000, 1000, 1)).toBeNull();
  });
});

describe("formatRate", () => {
  it("choisit l'unité selon la valeur", () => {
    expect(formatRate(850)).toBe("850 o/s");
    expect(formatRate(12_500)).toBe("12,5 Ko/s");
    expect(formatRate(3_200_000)).toBe("3,2 Mo/s");
    expect(formatRate(null)).toBe("—");
  });
});

describe("formatLatency", () => {
  it("arrondit en millisecondes, ou dit hors ligne", () => {
    expect(formatLatency(23.4)).toBe("23 ms");
    expect(formatLatency(null)).toBe("Hors ligne");
  });
});

describe("courbes", () => {
  it("ramène le débit au plus haut de la fenêtre", () => {
    expect(scaleToPeak([50, 100, 25])).toEqual([50, 100, 25]);
    expect(scaleToPeak([])).toEqual([]);
  });

  it("ramène la latence à l'échelle de 200 ms", () => {
    expect(scaleLatency([100, 400])).toEqual([50, 200]);
  });
});
