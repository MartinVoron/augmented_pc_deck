import { describe, expect, it } from "vitest";
import { buttonStyle, buttonVars, sanitizeButtons, sanitizeButtonLook } from ".";

describe("réglages des boutons", () => {
  it("n'enregistre rien tant que tout est par défaut", () => {
    expect(sanitizeButtons(undefined)).toBeUndefined();
    expect(
      sanitizeButtons({
        app: { style: "theme" },
        notch: { style: "bizarre" },
        notchPage: {},
      }),
    ).toBeUndefined();
  });

  it("ramène une couleur invalide au thème et garde une couleur valide", () => {
    expect(sanitizeButtonLook({ style: "flat", color: "#FF8800" })).toEqual({
      style: "flat",
      color: "#ff8800",
    });
    expect(sanitizeButtonLook({ style: "relief", color: "rouge" })).toEqual({ style: "relief" });
  });

  it("ne pose aucune variable pour un bouton au thème", () => {
    expect(buttonVars({ style: "theme" })).toBeUndefined();
    expect(buttonStyle(undefined)).toBe("");
  });

  it("pose la couleur du fond et le style à plat ou en relief", () => {
    expect(buttonVars({ style: "theme", color: "#336699" })).toEqual({
      "--key-bg": "#336699",
      "--key-bg-hover": "color-mix(in srgb, #336699 85%, white)",
    });
    expect(buttonVars({ style: "flat" })).toMatchObject({
      "--key-border": "transparent",
      "--key-shadow": "none",
    });
    expect(buttonVars({ style: "relief" })?.["--key-shadow"]).toContain("inset");
    expect(buttonStyle({ style: "flat", color: "#336699" })).toContain("--key-bg: #336699");
  });
});
