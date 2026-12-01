import { describe, expect, it } from "vitest";
import {
  appliedAppearance,
  applyToDocument,
  clampBlur,
  DEFAULT_APPEARANCE,
  resolveTheme,
  sanitizeAppearance,
} from ".";

describe("apparence", () => {
  it("prend le thème Sombre pour une configuration absente ou inconnue", () => {
    expect(sanitizeAppearance(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(DEFAULT_APPEARANCE.theme).toBe("dark");
    expect(sanitizeAppearance({ theme: "neon", mode: "sepia" })).toEqual(DEFAULT_APPEARANCE);
  });

  it("passe les anciens thèmes au thème le plus proche", () => {
    expect(sanitizeAppearance({ theme: "classic", mode: "light" }).theme).toBe("dark");
    expect(sanitizeAppearance({ theme: "glass", mode: "dark" }).theme).toBe("glass");
    expect(sanitizeAppearance({ theme: "glass", mode: "system" }).theme).toBe("glass");
    expect(sanitizeAppearance({ theme: "glass", mode: "light" }).theme).toBe("light");
  });

  it("n'enregistre plus le mode clair ou sombre", () => {
    expect(sanitizeAppearance({ theme: "glass", mode: "dark", blur: 30 })).toEqual({
      theme: "glass",
      blur: 30,
    });
  });

  it("suit Windows avec « Comme Windows »", () => {
    const system = { theme: "system" as const, blur: 100 };
    expect(resolveTheme(system, true)).toBe("dark");
    expect(resolveTheme(system, false)).toBe("light");
    expect(resolveTheme({ ...system, theme: "glass" }, false)).toBe("glass");
  });

  it("garde le niveau de flou entre 0 et 100, 100 par défaut", () => {
    expect(clampBlur(undefined)).toBe(100);
    expect(clampBlur("50")).toBe(100);
    expect(clampBlur(-10)).toBe(0);
    expect(clampBlur(140)).toBe(100);
    expect(clampBlur(42.4)).toBe(42);
    expect(sanitizeAppearance({ theme: "glass", blur: 30 }).blur).toBe(30);
  });

  it("affiche le Verre macOS en sombre et le Clair en clair", () => {
    expect(appliedAppearance({ theme: "glass", blur: 40 }, false, false)).toEqual({
      theme: "glass",
      scheme: "dark",
      blur: 40,
    });
    expect(appliedAppearance({ theme: "light" }, true, false)).toEqual({
      theme: "light",
      scheme: "light",
      blur: 100,
    });
  });

  it("revient au Sombre quand la fenêtre est ancrée en encoche", () => {
    expect(appliedAppearance({ theme: "light", blur: 0 }, false, true)).toEqual({
      theme: "dark",
      scheme: "dark",
      blur: 100,
    });
  });

  it("pose les attributs lus par theme.css", () => {
    const root = document.createElement("html");
    applyToDocument(root, { theme: "light", scheme: "light", blur: 40 });
    expect(root.dataset.theme).toBe("light");
    expect(root.dataset.scheme).toBe("light");
    expect(root.style.getPropertyValue("--glass-level")).toBe("0.4");

    applyToDocument(root, { theme: "glass", scheme: "dark", blur: 100 });
    expect(root.dataset.theme).toBe("glass");
    expect(root.style.getPropertyValue("--glass-level")).toBe("1");
  });
});
