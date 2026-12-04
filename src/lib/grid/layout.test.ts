import { describe, expect, it } from "vitest";
import { DEFAULT_PAGES, type TileConfig } from "./defaultLayout";
import {
  addTile,
  moveTile,
  pageToShow,
  removeTile,
  resizeTile,
  notchPage,
  sanitizePages,
  sanitizeTiles,
} from "./layout";

const tiles: TileConfig[] = [
  { id: "a", kind: "timers", title: "A", size: "4x4" },
  { id: "b", kind: "music", title: "B", size: "8x8" },
  { id: "c", kind: "gmail", title: "C", size: "4x4" },
];

const ids = (list: TileConfig[]) => list.map((tile) => tile.id);

describe("disposition de la grille", () => {
  it("ajoute une tuile 1×1 avec un identifiant libre", () => {
    const once = addTile([], "timers");
    const twice = addTile(once, "timers");

    expect(twice.map((t) => t.id)).toEqual(["timers-1", "timers-2"]);
    expect(twice[1]).toMatchObject({ kind: "timers", title: "Minuteurs", size: "4x4" });
  });

  it("garde des identifiants uniques d'une page à l'autre", () => {
    const other = [{ id: "timers-1" }, { id: "timers-2" }];
    expect(addTile([], "timers", other)[0].id).toBe("timers-3");
  });

  it("supprime une tuile", () => {
    expect(ids(removeTile(tiles, "b"))).toEqual(["a", "c"]);
  });

  it("redimensionne une tuile sans toucher aux autres", () => {
    const result = resizeTile(tiles, "a", "8x4");

    expect(result[0].size).toBe("8x4");
    expect(result[1]).toBe(tiles[1]);
  });

  it("déplace une tuile", () => {
    expect(ids(moveTile(tiles, "a", 2))).toEqual(["b", "c", "a"]);
    expect(ids(moveTile(tiles, "c", 0))).toEqual(["c", "a", "b"]);
  });

  it("ne sort pas des limites en déplaçant", () => {
    expect(ids(moveTile(tiles, "a", -1))).toEqual(["a", "b", "c"]);
    expect(ids(moveTile(tiles, "c", 99))).toEqual(["a", "b", "c"]);
  });

  it("ignore les tuiles inconnues lues dans la configuration", () => {
    const result = sanitizeTiles([
      { id: "a", kind: "timers", title: "A", size: "4x4" },
      { id: "x", kind: "inconnu", title: "Inconnu", size: "4x4" },
      { id: "y", kind: "music", title: "Musique", size: "grande" },
    ]);

    expect(ids(result)).toEqual(["a"]);
  });

  it("garde une taille personnalisée, ramenée dans les bornes", () => {
    const result = sanitizeTiles([
      { id: "a", kind: "timers", title: "A", size: "12x8" },
      { id: "b", kind: "music", title: "B", size: "400x30" },
      { id: "c", kind: "gmail", title: "C", size: "0x2" },
    ]);

    expect(result.map((tile) => tile.size)).toEqual(["12x8", "40x24"]);
  });

  it("affiche la page demandée, sinon l'écran d'accueil", () => {
    const pages = [
      { id: "a", name: "A", tiles: [] },
      { id: "accueil", name: "Accueil", home: true, tiles: [] },
    ];
    expect(pageToShow(pages, "a").id).toBe("a");
    expect(pageToShow(pages, "").id).toBe("accueil");
    expect(pageToShow(pages, "inconnue").id).toBe("accueil");
    expect(pageToShow([pages[0]], undefined).id).toBe("a");
  });

  it("propose l'écran d'accueil au premier lancement", () => {
    const home = DEFAULT_PAGES[0];
    expect(home.home).toBe(true);
    expect(home.tiles.map((t) => t.kind)).toEqual(["clock", "weather", "todos"]);
  });

  it("finit la disposition de départ par la page de l'encoche", () => {
    expect(DEFAULT_PAGES.at(-1)).toMatchObject({ id: "notch", name: "Page notch", notch: true });
  });

  it("trouve la page de l'encoche, ou celle de départ si elle manque", () => {
    const pages = [
      { id: "a", name: "A", tiles: [] },
      { id: "b", name: "B", notch: true, tiles: [] },
    ];
    expect(notchPage(pages).id).toBe("b");
    expect(notchPage([pages[0]]).notch).toBe(true);
  });

  it("utilise la disposition par défaut tant que la configuration n'est pas chargée", () => {
    expect(sanitizePages(undefined)).toBe(DEFAULT_PAGES);
    expect(sanitizePages([])).toBe(DEFAULT_PAGES);
  });
});
