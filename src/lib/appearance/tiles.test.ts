import { describe, expect, it } from "vitest";
import { sanitizeTilesLook, tileFill, tileText } from ".";
import { sanitizeTiles } from "../grid/layout";

describe("réglages des tuiles", () => {
  it("n'enregistre rien tant que tout est par défaut", () => {
    expect(sanitizeTilesLook({ opacity: 100, app: "theme", notchPage: "theme" })).toBeUndefined();
    expect(sanitizeTilesLook(undefined)).toBeUndefined();
  });

  it("garde la transparence et ramène un style inconnu au thème", () => {
    expect(sanitizeTilesLook({ opacity: 40, app: "relief", notchPage: "bizarre" })).toEqual({
      opacity: 40,
      app: "relief",
      notchPage: "theme",
    });
  });

  it("donne le fond du thème sans couleur ni transparence", () => {
    expect(tileFill({}, undefined, "dark")).toBeUndefined();
  });

  it("donne la couleur propre de la tuile, opaque ou transparente", () => {
    const opaque = { opacity: 100, app: "theme", notchPage: "theme" } as const;
    expect(tileFill({ color: "#ff0000" }, opaque, "dark")).toBe("#ff0000");

    const half = { opacity: 50, app: "theme", notchPage: "theme" } as const;
    expect(tileFill({ color: "#ff0000" }, half, "dark")).toBe("rgb(255 0 0 / 0.5)");
  });

  it("applique la transparence à une tuile sans couleur propre", () => {
    const half = { opacity: 50, app: "theme", notchPage: "theme" } as const;
    expect(tileFill({}, half, "light")).toBe("rgb(255 255 255 / 0.5)");
  });

  it("garde seulement une couleur hexadécimale valide", () => {
    const [valid, invalid] = sanitizeTiles([
      { id: "a", kind: "todos", title: "A", size: "1x1", color: "#FF8800" },
      { id: "b", kind: "todos", title: "B", size: "1x1", color: "rouge" },
    ]);
    expect(valid.color).toBe("#ff8800");
    expect(invalid.color).toBeUndefined();
  });
});

describe("texte des tuiles", () => {
  it("garde le texte du thème sans fond personnalisé", () => {
    expect(tileText({}, undefined, "dark")).toBeUndefined();
  });

  it("passe le texte en foncé sur une couleur claire, en clair sur une couleur sombre", () => {
    const opaque = { opacity: 100, app: "theme", notchPage: "theme" } as const;
    expect(tileText({ color: "#ffe066" }, opaque, "dark")?.text).toBe("#101218");
    expect(tileText({ color: "#1d3557" }, opaque, "light")?.text).toBe("#f5f5f7");
  });

  it("tient compte de la transparence sur le fond du thème", () => {
    const faint = { opacity: 10, app: "theme", notchPage: "theme" } as const;
    expect(tileText({ color: "#ffffff" }, faint, "dark")?.text).toBe("#f5f5f7");
  });
});
