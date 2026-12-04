/**
 * Taille d'une tuile : largeur × hauteur, en cases entières de la grille
 * (`"2x1"` : deux cases de large, une de haut).
 */
export type TileSize = `${number}x${number}`;

/**
 * Nombre de cases de la grille actuelle pour une case de l'ancienne grille : une
 * tuile 1×1 d'avant occupe 4×4 cases, et c'est sa taille minimale.
 */
export const CELLS_PER_UNIT = 4;

/** Plus petite tuile : une case de l'ancienne grille (4 × 4 cases). */
export const TILE_SPAN_MIN: TileSpan = { columns: CELLS_PER_UNIT, rows: CELLS_PER_UNIT };

/** Tailles proposées d'office (leur nom, en anciennes cases) ; les autres sont personnalisées. */
export type PresetTileSize = "1x1" | "2x1" | "2x2";

export const PRESET_TILE_SIZES: PresetTileSize[] = ["1x1", "2x1", "2x2"];

/** Anciennes cases de chaque taille proposée, en cases de la grille actuelle. */
const PRESET_SPANS: Record<PresetTileSize, TileSpan> = {
  "1x1": { columns: CELLS_PER_UNIT, rows: CELLS_PER_UNIT },
  "2x1": { columns: 2 * CELLS_PER_UNIT, rows: CELLS_PER_UNIT },
  "2x2": { columns: 2 * CELLS_PER_UNIT, rows: 2 * CELLS_PER_UNIT },
};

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
export const TILE_SPAN_LIMITS: TileSpan = {
  columns: 10 * CELLS_PER_UNIT,
  rows: 6 * CELLS_PER_UNIT,
};

/** Taille écrite à partir d'un nombre de colonnes et de lignes. */
export function tileSize(span: TileSpan): TileSize {
  return `${span.columns}x${span.rows}`;
}

/** Taille proposée d'office (nom « 1x1 », « 2x1 », « 2x2 ») en cases de la grille actuelle. */
export function presetTileSize(preset: PresetTileSize): TileSize {
  return tileSize(PRESET_SPANS[preset]);
}

/**
 * Lit une taille enregistrée (`"12x8"`). Une valeur illisible donne `undefined` ;
 * une taille hors bornes est ramenée dans les bornes.
 */
export function parseTileSize(raw: string): TileSize | undefined {
  const match = /^(\d+)x(\d+)$/.exec(raw);
  if (!match) return undefined;
  const columns = Number(match[1]);
  const rows = Number(match[2]);
  if (columns < 1 || rows < 1) return undefined;
  return tileSize({
    columns: Math.min(Math.max(columns, TILE_SPAN_MIN.columns), TILE_SPAN_LIMITS.columns),
    rows: Math.min(Math.max(rows, TILE_SPAN_MIN.rows), TILE_SPAN_LIMITS.rows),
  });
}

/** Colonnes et lignes occupées par une tuile (1 × 1 pour une taille illisible). */
export function tileSpan(size: TileSize): TileSpan {
  const [columns, rows] = size.split("x").map(Number);
  return { columns: columns || 1, rows: rows || 1 };
}

/** Vrai si la taille est une taille proposée d'office. */
export function isPresetTileSize(size: TileSize): boolean {
  return PRESET_TILE_SIZES.some((preset) => presetTileSize(preset) === size);
}

/**
 * Affichage du contenu d'une tuile : celui de la taille proposée la plus proche.
 * Deux anciennes cases ou plus (8 cases) dans les deux sens : grand (2×2) ; deux
 * anciennes colonnes ou plus : large (2×1) ; sinon petit (1×1).
 */
export function tileLook(size: TileSize): PresetTileSize {
  const { columns, rows } = tileSpan(size);
  const large = 2 * CELLS_PER_UNIT;
  if (columns >= large && rows >= large) return "2x2";
  if (columns >= large) return "2x1";
  return "1x1";
}
