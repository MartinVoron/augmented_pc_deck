import { describe, expect, it } from "vitest";
import {
  appliedAppearance,
  applyToDocument,
  clampBlur,
  customize,
  DEFAULT_APPEARANCE,
  resolveTheme,
  sanitizeAppearance,
  surfaceFill,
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

  it("garde les personnalisations valides et efface les autres", () => {
    const custom = sanitizeAppearance({
      theme: "dark",
      custom: { app: { color: "#FF0000", opacity: 150 }, notch: { color: "rouge" } },
    }).custom;
    expect(custom?.app).toEqual({ color: "#ff0000", opacity: 100 });
    expect(custom?.notch).toEqual({ opacity: 100 });
    expect(sanitizeAppearance({ theme: "dark", custom: { app: { opacity: 100 } } })).toEqual(
      DEFAULT_APPEARANCE,
    );
  });

  it("retire les personnalisations quand tout revient par défaut", () => {
    const set = customize(undefined, (custom) => (custom.app = { color: "#123456", opacity: 80 }));
    expect(set.custom?.app).toEqual({ color: "#123456", opacity: 80 });

    const reset = customize(set, (custom) => (custom.app = { opacity: 100 }));
    expect(reset).toEqual(DEFAULT_APPEARANCE);
    expect("custom" in reset).toBe(false);
  });

  it("calcule la couleur d'une zone avec son opacité", () => {
    expect(surfaceFill({ opacity: 100 }, "#0a0b0e")).toBe("#0a0b0e");
    expect(surfaceFill({ color: "#ff8000", opacity: 100 }, "#000000")).toBe("#ff8000");
    expect(surfaceFill({ color: "#ff8000", opacity: 50 }, "#000000")).toBe("rgb(255 128 0 / 0.5)");
    expect(surfaceFill({ opacity: 0 }, "#000000")).toBe("rgb(0 0 0 / 0)");
  });

  it("pose les variables de personnalisation et les retire par défaut", () => {
    const root = document.createElement("html");
    const applied = { theme: "dark" as const, scheme: "dark" as const, blur: 100 };
    const custom = {
      app: { color: "#112233", opacity: 100 },
      notch: { opacity: 40 },
      notchPage: { opacity: 100 },
      background: "fond-1.png",
    };
    applyToDocument(root, applied, { custom, backdrop: "data:image/png;base64,AQID" });
    expect(root.style.getPropertyValue("--app-bg")).toContain("data:image/png;base64,AQID");
    expect(root.style.getPropertyValue("--app-bg")).toContain("#112233");
    expect(root.style.getPropertyValue("--notch-fill")).toBe("rgb(0 0 0 / 0.4)");
    expect(root.style.getPropertyValue("--notch-page-fill")).toBe("");

    applyToDocument(root, applied, {});
    expect(root.style.getPropertyValue("--app-bg")).toBe("");
    expect(root.style.getPropertyValue("--notch-fill")).toBe("");
  });

  it("ne touche pas au fond de l'application quand l'encoche est ancrée", () => {
    const root = document.createElement("html");
    const applied = { theme: "dark" as const, scheme: "dark" as const, blur: 100 };
    const custom = { app: { opacity: 30 }, notch: { opacity: 100 }, notchPage: { opacity: 100 } };
    applyToDocument(root, applied, { custom, app: false });
    expect(root.style.getPropertyValue("--app-bg")).toBe("");
  });
});
