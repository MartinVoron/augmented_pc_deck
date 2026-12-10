import { describe, expect, it, vi } from "vitest";
import { dayLabel, describe as describeCode, formatTemperature } from ".";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("météo : codes et libellés", () => {
  it.each([
    [0, "Ciel dégagé", "clear"],
    [1, "Plutôt dégagé", "clear"],
    [2, "Éclaircies", "partly"],
    [3, "Couvert", "cloudy"],
    [48, "Brouillard", "fog"],
    [53, "Bruine", "drizzle"],
    [57, "Bruine verglaçante", "drizzle"],
    [61, "Pluie faible", "rain"],
    [63, "Pluie", "rain"],
    [65, "Forte pluie", "rain"],
    [67, "Pluie verglaçante", "rain"],
    [75, "Neige", "snow"],
    [81, "Averses", "rain"],
    [86, "Averses de neige", "snow"],
    [95, "Orage", "storm"],
    [99, "Orage et grêle", "storm"],
    [42, "Temps inconnu", "cloudy"],
  ])("code %i : %s", (code, label, icon) => {
    expect(describeCode(code)).toEqual({ label, icon });
  });

  it("arrondit les températures sans afficher -0°", () => {
    expect(formatTemperature(9.4)).toBe("9°");
    expect(formatTemperature(-0.2)).toBe("0°");
    expect(formatTemperature(-3.6)).toBe("-4°");
  });

  it("nomme le premier jour « Auj. », puis le jour de la semaine", () => {
    expect(dayLabel("2026-12-10", 0)).toBe("Auj.");
    expect(dayLabel("2026-12-12", 2)).toMatch(/^sam\.?$/);
  });
});
