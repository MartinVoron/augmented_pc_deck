import { describe, expect, it } from "vitest";
import { shortcutFromEvent, shortcutKeys } from "./shortcut";

const press = (
  code: string,
  mods: Partial<Record<"ctrl" | "alt" | "shift" | "meta", boolean>>,
) => ({
  code,
  ctrlKey: mods.ctrl ?? false,
  altKey: mods.alt ?? false,
  shiftKey: mods.shift ?? false,
  metaKey: mods.meta ?? false,
});

describe("shortcutFromEvent", () => {
  it("donne le raccourci au format du greffon", () => {
    expect(shortcutFromEvent(press("Space", { ctrl: true, alt: true }))).toBe("Ctrl+Alt+Space");
    expect(shortcutFromEvent(press("KeyK", { ctrl: true, shift: true }))).toBe("Ctrl+Shift+K");
    expect(shortcutFromEvent(press("Digit5", { meta: true }))).toBe("Super+5");
  });

  it("attend une vraie touche après les touches de modification", () => {
    expect(shortcutFromEvent(press("ControlLeft", { ctrl: true }))).toBeNull();
    expect(shortcutFromEvent(press("AltRight", { ctrl: true, alt: true }))).toBeNull();
  });

  it("refuse une touche ordinaire seule ou avec Maj, mais pas F1 à F24", () => {
    expect(shortcutFromEvent(press("KeyA", {}))).toBeNull();
    expect(shortcutFromEvent(press("KeyA", { shift: true }))).toBeNull();
    expect(shortcutFromEvent(press("F9", {}))).toBe("F9");
  });
});

describe("shortcutKeys", () => {
  it("nomme les touches en français", () => {
    expect(shortcutKeys("Ctrl+Alt+Space")).toEqual(["Ctrl", "Alt", "Espace"]);
    expect(shortcutKeys("Shift+Super+ArrowUp")).toEqual(["Maj", "Win", "↑"]);
  });
});
