import { DEFAULT_PAGES, defaultNotchPage, type PageConfig, type TileConfig } from "./defaultLayout";
import { isTileKind, TILES, type TileKind } from "./registry";
import { TILE_SPANS, type TileSize } from "./types";

export const TILE_SIZES = Object.keys(TILE_SPANS) as TileSize[];

function isTileSize(size: string): size is TileSize {
  return size in TILE_SPANS;
}

type RawTile = { id: string; kind: string; title: string; size: string };

/**
 * Garde seulement les tuiles valides d'une liste lue dans la configuration
 * (un module inconnu ou une taille inconnue sont ignorés au lieu de tout casser).
 */
export function sanitizeTiles(tiles: RawTile[]): TileConfig[] {
  return tiles.flatMap((tile) =>
    isTileKind(tile.kind) && isTileSize(tile.size)
      ? [{ ...tile, kind: tile.kind, size: tile.size }]
      : [],
  );
}

/** Pages lues dans la configuration ; la disposition par défaut tant qu'elle n'est pas chargée. */
export function sanitizePages(
  pages:
    { id: string; name: string; home?: boolean; notch?: boolean; tiles?: RawTile[] }[] | undefined,
): PageConfig[] {
  if (!pages || pages.length === 0) return DEFAULT_PAGES;
  return pages.map((page) => ({ ...page, tiles: sanitizeTiles(page.tiles ?? []) }));
}

/** Écran d'accueil : la page marquée comme telle, sinon la première. */
export function homePage(pages: PageConfig[]): PageConfig {
  return pages.find((page) => page.home) ?? pages[0];
}

/**
 * Page de l'encoche : celle marquée comme telle, sinon celle proposée au départ
 * (la configuration lue l'ajoute si elle manque, voir `withDefaults`).
 */
export function notchPage(pages: PageConfig[]): PageConfig {
  return pages.find((page) => page.notch) ?? defaultNotchPage();
}

/** Page à afficher : celle demandée si elle existe, sinon l'écran d'accueil. */
export function pageToShow(pages: PageConfig[], id: string | undefined): PageConfig {
  return pages.find((page) => page.id === id) ?? homePage(pages);
}

/** Toutes les tuiles de toutes les pages. */
export function allTiles(pages: { tiles: { id: string }[] }[]): { id: string }[] {
  return pages.flatMap((page) => page.tiles);
}

/** Identifiant libre pour une nouvelle tuile (unique dans toutes les pages). */
export function newTileId(taken: { id: string }[], kind: TileKind): string {
  let n = 1;
  while (taken.some((tile) => tile.id === `${kind}-${n}`)) n++;
  return `${kind}-${n}`;
}

/**
 * Ajoute une tuile 1×1 d'un module à la fin de la grille. `taken` : toutes les tuiles
 * existantes, pour que l'identifiant reste unique d'une page à l'autre.
 */
export function addTile(
  tiles: TileConfig[],
  kind: TileKind,
  taken: { id: string }[] = tiles,
): TileConfig[] {
  return [...tiles, { id: newTileId(taken, kind), kind, title: TILES[kind].title, size: "1x1" }];
}

export function removeTile(tiles: TileConfig[], id: string): TileConfig[] {
  return tiles.filter((tile) => tile.id !== id);
}

export function resizeTile(tiles: TileConfig[], id: string, size: TileSize): TileConfig[] {
  return tiles.map((tile) => (tile.id === id ? { ...tile, size } : tile));
}

/** Déplace un élément à une nouvelle position (bornée aux limites de la liste). */
function move<T extends { id: string }>(list: T[], id: string, toIndex: number): T[] {
  const from = list.findIndex((item) => item.id === id);
  if (from === -1) return list;
  const target = Math.max(0, Math.min(toIndex, list.length - 1));
  const result = [...list];
  const [item] = result.splice(from, 1);
  result.splice(target, 0, item);
  return result;
}

/** Déplace une tuile à une nouvelle position (bornée aux limites de la liste). */
export function moveTile(tiles: TileConfig[], id: string, toIndex: number): TileConfig[] {
  return move(tiles, id, toIndex);
}
