import { describe, expect, it } from "vitest";
import { formatChange, formatPrice, parseSymbolList, trend } from ".";

describe("cours", () => {
  it("lit les symboles saisis, en majuscules, sans doublon", () => {
    expect(parseSymbolList("aapl\nBTC-USD, msft ;aapl\n\n")).toEqual({
      symbols: ["AAPL", "BTC-USD", "MSFT"],
      rejected: [],
      truncated: false,
    });
  });

  it("renvoie à part les symboles mal formés", () => {
    expect(parseSymbolList("AAPL\nA B\n../etc")).toEqual({
      symbols: ["AAPL"],
      rejected: ["A B", "../ETC"],
      truncated: false,
    });
  });

  it("garde au plus 10 symboles et signale la liste trop longue", () => {
    const text = Array.from({ length: 12 }, (_, i) => `S${i}`).join("\n");
    const parsed = parseSymbolList(text);
    expect(parsed.symbols).toHaveLength(10);
    expect(parsed.truncated).toBe(true);
    expect(parseSymbolList("AAPL").truncated).toBe(false);
  });

  it("affiche la variation avec son signe", () => {
    expect(formatChange(1.256)).toBe("+1,26 %");
    expect(formatChange(-0.4)).toBe("−0,40 %");
    expect(formatChange(0)).toBe("0,00 %");
    expect(formatChange(null)).toBe("—");
  });

  it("affiche le prix avec sa devise et plus de décimales pour les petits cours", () => {
    expect(formatPrice(64210.5, "USD")).toMatch(/^64\s210,50 USD$/);
    expect(formatPrice(0.5123, "")).toBe("0,5123");
    expect(formatPrice(null, "USD")).toBe("—");
  });

  it("donne le sens de la variation", () => {
    expect(trend(2)).toBe("up");
    expect(trend(-2)).toBe("down");
    expect(trend(0)).toBe("flat");
    expect(trend(null)).toBe("flat");
  });
});
