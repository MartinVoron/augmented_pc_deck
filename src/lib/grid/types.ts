/**
 * Taille d'une tuile : largeur × hauteur, en cases entières de la grille
 * (`"2x1"` : deux cases de large, une de haut).
 */
export type TileSize = `${number}x${number}`;

/** Tailles proposées d'office ; les autres sont des tailles personnalisées. */
export type PresetTileSize = "1x1" | "2x1" | "2x2";

export const PRESET_TILE_SIZES: PresetTileSize[] = ["1x1", "2x1", "2x2"];

/** Couleur d'accent d'une tuile (voir `src/lib/theme.css`). */
export type TileAccent = "accent" | "success" | "warning" | "danger" | "purple";

/** Nombre de colonnes et de lignes occupées par une tuile. */
export interface TileSpan {
  columns: number;
  rows: number;
}

/**
 * Bornes d'une taille personnalisée : la plus grande grille possible (fenêtre au
 * format Grand, encoche personnalisée la plus large). La page refuse en plus ce
 * qui ne tient pas chez elle.
 */
export const TILE_SPAN_LIMITS: TileSpan = { columns: 10, rows: 6 };

/** Taille écrite à partir d'un nombre de colonnes et de lignes. */
export function tileSize(span: TileSpan): TileSize {
  return `${span.columns}x${span.rows}`;
}

/**
 * Lit une taille enregistrée (`"3x2"`). Une valeur illisible donne `undefined` ;
 * une taille hors bornes est ramenée dans les bornes.
 */
export function parseTileSize(raw: string): TileSize | undefined {
  const match = /^(\d+)x(\d+)$/.exec(raw);
  if (!match) return undefined;
  const columns = Number(match[1]);
  const rows = Number(match[2]);
  if (columns < 1 || rows < 1) return undefined;
  return tileSize({
    columns: Math.min(columns, TILE_SPAN_LIMITS.columns),
    rows: Math.min(rows, TILE_SPAN_LIMITS.rows),
  });
}

/** Colonnes et lignes occupées par une tuile (1 × 1 pour une taille illisible). */
export function tileSpan(size: TileSize): TileSpan {
  const [columns, rows] = size.split("x").map(Number);
  return { columns: columns || 1, rows: rows || 1 };
}

export function isPresetTileSize(size: string): size is PresetTileSize {
  return (PRESET_TILE_SIZES as string[]).includes(size);
}

/**
 * Affichage du contenu d'une tuile : celui de la taille proposée la plus proche.
 * Deux cases ou plus dans les deux sens : grand (2×2) ; deux colonnes ou plus :
 * large (2×1) ; une seule colonne : petit (1×1).
 */
export function tileLook(size: TileSize): PresetTileSize {
  const { columns, rows } = tileSpan(size);
  if (columns >= 2 && rows >= 2) return "2x2";
  if (columns >= 2) return "2x1";
  return "1x1";
}
