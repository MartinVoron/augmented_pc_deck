import { describe, expect, it } from "vitest";
import { customize } from ".";
import {
  nameTaken,
  parsePresetFile,
  presetFile,
  sanitizePresets,
  uniqueName,
  withBackground,
  withMedia,
  withoutBackground,
  withoutMedia,
  mediaNames,
} from "./presets";
import { DEFAULT_APPEARANCE, type AppearanceSettings } from ".";

const custom: AppearanceSettings = {
  theme: "light",
  blur: 40,
  custom: {
    app: { color: "#112233", opacity: 80 },
    notch: { opacity: 100 },
    notchPage: { opacity: 100 },
    background: "fond-1.png",
    tiles: { opacity: 60, app: "relief", notchPage: "theme" },
    buttons: {
      app: { style: "flat", color: "#abcdef" },
      notch: { style: "theme" },
      notchPage: { style: "theme" },
    },
  },
};

describe("préréglages d'apparence", () => {
  it("garde les réglages valides et ignore ceux sans nom ou sans identifiant", () => {
    const presets = sanitizePresets([
      { id: "a", name: "  Nuit  ", appearance: custom },
      { id: "a", name: "Doublon", appearance: custom },
      { id: "b", name: "" },
      { name: "Sans identifiant" },
      "pas un objet",
    ]);
    expect(presets.map((preset) => preset.name)).toEqual(["Nuit"]);
    expect(presets[0].appearance.custom?.tiles?.app).toBe("relief");
  });

  it("rend un nom libre en numérotant les doublons", () => {
    const presets = sanitizePresets([
      { id: "a", name: "Nuit", appearance: DEFAULT_APPEARANCE },
      { id: "b", name: "Nuit (2)", appearance: DEFAULT_APPEARANCE },
    ]);
    expect(nameTaken(presets, "nuit")).toBe(true);
    expect(nameTaken(presets, "nuit", "a")).toBe(false);
    expect(uniqueName(presets, "Nuit")).toBe("Nuit (3)");
    expect(uniqueName(presets, "Jour")).toBe("Jour");
  });

  it("exporte sans nom de fichier local et réimporte l'image en data URL", () => {
    const content = presetFile("Nuit", custom, { background: "data:image/png;base64,AQID" });
    expect(content).not.toContain("fond-1.png");

    const parsed = parsePresetFile(content);
    expect(parsed.name).toBe("Nuit");
    expect(parsed.media.background).toBe("data:image/png;base64,AQID");
    expect(parsed.appearance.custom?.background).toBeUndefined();
    expect(parsed.appearance.custom?.buttons?.app).toEqual({ style: "flat", color: "#abcdef" });
    expect(parsed.appearance.theme).toBe("light");
  });

  it("refuse un fichier qui n'est pas un préréglage", () => {
    expect(() => parsePresetFile("pas du json")).toThrow("n'est pas un préréglage");
    expect(() => parsePresetFile(JSON.stringify({ format: "autre" }))).toThrow(
      "n'est pas un préréglage",
    );
  });

  it("ignore une image de fond qui n'est pas une image", () => {
    const text = JSON.stringify({
      format: "augmented-pc-deck/apparence",
      name: "X",
      appearance: {},
      background: "<script>",
    });
    expect(parsePresetFile(text).media.background).toBeUndefined();
  });

  it("exporte et réimporte chaque média : fond, vidéo de fond, page et logo de l'encoche", () => {
    const withMedia = customize(custom, (next) => {
      next.background = "fond-1.webm";
      next.notchPageBackground = "fond-2.mp4";
      next.notchMedia = "fond-3.png";
    });
    const parsed = parsePresetFile(
      presetFile("Tout", withMedia, {
        background: "data:video/webm;base64,AQID",
        notchPageBackground: "data:video/mp4;base64,AQID",
        notchMedia: "data:image/png;base64,AQID",
      }),
    );
    expect(parsed.media).toEqual({
      background: "data:video/webm;base64,AQID",
      notchPageBackground: "data:video/mp4;base64,AQID",
      notchMedia: "data:image/png;base64,AQID",
    });
    expect(withoutMedia(parsed.appearance).custom?.notchMedia).toBeUndefined();
  });

  it("lit un fichier de la version 1, qui ne porte que le fond", () => {
    const text = JSON.stringify({
      format: "augmented-pc-deck/apparence",
      name: "Ancien",
      appearance: {},
      background: "data:image/jpeg;base64,AQID",
    });
    expect(parsePresetFile(text).media).toEqual({ background: "data:image/jpeg;base64,AQID" });
  });

  it("pose les fichiers copiés et retire ceux qui manquent", () => {
    const copied = withMedia(custom, { notchMedia: "fond-7.png" });
    expect(copied.custom?.notchMedia).toBe("fond-7.png");
    expect(copied.custom?.background).toBeUndefined();
    expect(mediaNames(copied)).toEqual({ notchMedia: "fond-7.png" });
  });

  it("pose et retire l'image de fond sans toucher au reste", () => {
    const withImage = withBackground(custom, "fond-9.png");
    expect(withImage.custom?.background).toBe("fond-9.png");
    expect(withImage.custom?.tiles).toEqual(custom.custom?.tiles);
    expect(withoutBackground(withImage).custom?.background).toBeUndefined();
  });
});
