import { describe, expect, it } from "vitest";
import {
  applyToDocument,
  buttonVars,
  customize,
  inkVars,
  isVideoName,
  sanitizeAppearance,
  sanitizeButtonLook,
  zoneInk,
} from ".";

describe("couleur d'écriture", () => {
  it("garde une écriture valide par zone et la ramène en minuscules", () => {
    const appearance = sanitizeAppearance({
      custom: { app: { text: "#FFAA00", opacity: 100 } },
    });
    expect(appearance.custom?.app).toEqual({ text: "#ffaa00", opacity: 100 });
  });

  it("ignore une écriture invalide", () => {
    const appearance = sanitizeAppearance({
      custom: { notch: { text: "rouge", opacity: 100 } },
    });
    expect(appearance.custom).toBeUndefined();
  });

  it("compte une écriture comme une personnalisation", () => {
    const appearance = customize(undefined, (custom) => {
      custom.notchPage.text = "#123456";
    });
    expect(appearance.custom?.notchPage.text).toBe("#123456");
  });

  it("donne une version atténuée à 70 % pour les textes secondaires", () => {
    expect(inkVars("#ff0000")).toEqual({ text: "#ff0000", muted: "rgb(255 0 0 / 0.7)" });
    expect(inkVars(undefined)).toBeUndefined();
  });

  it("lit l'écriture par défaut sur le fond quand aucune n'est choisie", () => {
    expect(zoneInk({ opacity: 100 }, "app", "dark")).toBe("#f5f5f7");
    expect(zoneInk({ opacity: 100, color: "#ffffff" }, "app", "dark")).toBe("#101218");
    expect(zoneInk({ opacity: 100, text: "#00ff00" }, "app", "light")).toBe("#00ff00");
  });

  it("pose l'écriture de la zone de l'application sur la racine", () => {
    const root = document.createElement("div");
    applyToDocument(
      root,
      { theme: "dark", scheme: "dark", blur: 100 },
      {
        custom: {
          app: { text: "#00ff00", opacity: 100 },
          notch: { opacity: 100 },
          notchPage: { opacity: 100 },
        },
      },
    );
    expect(root.style.getPropertyValue("--color-text")).toBe("#00ff00");
    expect(root.style.getPropertyValue("--color-text-muted")).toBe("rgb(0 255 0 / 0.7)");
  });

  it("ajoute l'écriture d'un bouton à sa couleur de texte", () => {
    expect(sanitizeButtonLook({ style: "theme", text: "#ABCDEF" })).toEqual({
      style: "theme",
      text: "#abcdef",
    });
    expect(buttonVars({ style: "theme", text: "#abcdef" })).toEqual({ "--key-fg": "#abcdef" });
  });
});

describe("fond image ou vidéo", () => {
  it("reconnaît une vidéo à son extension", () => {
    expect(isVideoName("fond-1.mp4")).toBe(true);
    expect(isVideoName("fond-2.WEBM")).toBe(true);
    expect(isVideoName("fond-3.png")).toBe(false);
  });

  it("garde une transparence d'image et la pose en voile sur l'image", () => {
    const appearance = sanitizeAppearance({
      custom: { background: "fond-1.png", backgroundOpacity: 40 },
    });
    expect(appearance.custom?.backgroundOpacity).toBe(40);

    const root = document.createElement("div");
    applyToDocument(
      root,
      { theme: "dark", scheme: "dark", blur: 100 },
      { custom: appearance.custom, backdrop: "data:image/png;base64,AQID" },
    );
    const background = root.style.getPropertyValue("--app-bg");
    expect(background).toContain("linear-gradient(rgb(10 11 14 / 0.6)");
    expect(background).toContain('url("data:image/png;base64,AQID")');
  });

  it("ne garde la transparence que pour un fond présent, et seulement si elle n'est pas pleine", () => {
    expect(sanitizeAppearance({ custom: { backgroundOpacity: 40 } }).custom).toBeUndefined();
    expect(
      sanitizeAppearance({ custom: { background: "fond-1.mp4", backgroundOpacity: 100 } }).custom
        ?.backgroundOpacity,
    ).toBeUndefined();
  });
});

describe("médias de l'encoche", () => {
  it("garde le média de l'encoche et le fond de sa page, sans valeur vide", () => {
    const appearance = sanitizeAppearance({
      custom: { notchMedia: "fond-5.webm", notchPageBackground: "" },
    });
    expect(appearance.custom?.notchMedia).toBe("fond-5.webm");
    expect(appearance.custom?.notchPageBackground).toBeUndefined();
  });
});

describe("transparence des médias de l'encoche", () => {
  it("garde la transparence seulement si le média existe et n'est pas plein", () => {
    const appearance = sanitizeAppearance({
      custom: { notchMedia: "fond-5.png", notchMediaOpacity: 30, notchPageBackgroundOpacity: 20 },
    });
    expect(appearance.custom?.notchMediaOpacity).toBe(30);
    expect(appearance.custom?.notchPageBackgroundOpacity).toBeUndefined();
  });
});
