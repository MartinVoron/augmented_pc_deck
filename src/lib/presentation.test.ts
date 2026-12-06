import { describe, expect, it, beforeEach } from "vitest";
import {
  appliquerPresentation,
  estRaccourciPresentation,
  presentation,
  togglePresentation,
} from "./presentation.svelte";

describe("mode présentation", () => {
  beforeEach(() => {
    presentation.masque = false;
    delete document.documentElement.dataset.presentation;
  });

  it("bascule le mode et l'attribut de la page", () => {
    togglePresentation();
    appliquerPresentation();
    expect(presentation.masque).toBe(true);
    expect(document.documentElement.dataset.presentation).toBe("masque");

    togglePresentation();
    appliquerPresentation();
    expect(document.documentElement.dataset.presentation).toBeUndefined();
  });

  it("reconnaît seulement Ctrl+Maj+P", () => {
    const touche = (init: KeyboardEventInit) => new KeyboardEvent("keydown", init);
    expect(estRaccourciPresentation(touche({ key: "P", ctrlKey: true, shiftKey: true }))).toBe(
      true,
    );
    expect(estRaccourciPresentation(touche({ key: "p", ctrlKey: true }))).toBe(false);
    expect(
      estRaccourciPresentation(touche({ key: "p", ctrlKey: true, shiftKey: true, altKey: true })),
    ).toBe(false);
  });
});
