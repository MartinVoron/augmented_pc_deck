import { describe, expect, it } from "vitest";
import { isTileKind, TILE_KINDS, TILES } from "./registry";
import { DEFAULT_PAGES } from "./defaultLayout";
import { PAGE_TEMPLATES } from "./pages";

describe("registre des tuiles", () => {
  it("décrit chaque type avec un titre, une couleur, une icône et un composant", () => {
    for (const kind of TILE_KINDS) {
      const tile = TILES[kind];
      expect(tile.title, kind).not.toBe("");
      expect(tile.accent, kind).toBeTruthy();
      expect(tile.icon, kind).toBeTypeOf("function");
      expect(tile.Tile, kind).toBeTypeOf("function");
    }
  });

  it("garde l'ordre du menu « Ajouter une tuile »", () => {
    expect(TILE_KINDS).toEqual([
      "launcher",
      "processes",
      "fenetres",
      "graphs",
      "network",
      "timers",
      "todos",
      "habits",
      "suivi",
      "notes",
      "music",
      "github",
      "gmail",
      "trello",
      "calendar",
      "claude",
      "clipboard",
      "clock",
      "weather",
      "bourse",
      "rss",
      "scripts",
      "api",
    ]);
  });

  it("ne reconnaît que les types du registre", () => {
    expect(isTileKind("clock")).toBe(true);
    expect(isTileKind("inconnu")).toBe(false);
    expect(isTileKind("toString")).toBe(false);
  });

  it("connaît tous les types utilisés par la disposition par défaut et les modèles", () => {
    const used = [
      ...DEFAULT_PAGES.flatMap((page) => page.tiles.map((tile) => tile.kind)),
      ...PAGE_TEMPLATES.flatMap((template) => template.tiles.map((tile) => tile.kind)),
    ];
    for (const kind of used) expect(isTileKind(kind), kind).toBe(true);
  });
});
