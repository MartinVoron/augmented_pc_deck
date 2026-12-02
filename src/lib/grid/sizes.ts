// Formats de taille prédéfinis (Petit, Moyen, Grand, Personnalisé) de la fenêtre
// normale et du panneau de l'encoche, en nombre de cases de la grille. Une page
// pleine refuse une nouvelle tuile : rien ne défile (voir DESIGN.md).
import { TILE_SPANS, type TileSize } from "./types";

/** Format choisi dans les paramètres. */
export type SizePreset = "small" | "medium" | "large" | "custom";

export const SIZE_PRESETS: SizePreset[] = ["small", "medium", "large", "custom"];

export const SIZE_PRESET_LABELS: Record<SizePreset, string> = {
  small: "Petit",
  medium: "Moyen",
  large: "Grand",
  custom: "Personnalisé",
};

/** Grille de `columns` × `rows` cases. */
export interface GridShape {
  columns: number;
  rows: number;
}

/**
 * Fenêtre normale : cases de la grille des tuiles, à droite du rail. Moyen est
 * proche de l'ancienne taille par défaut (1024 × 640). Personnalisé : la taille
 * que l'on donne soi-même à la fenêtre, retenue d'une fois sur l'autre.
 */
export const WINDOW_PRESETS: Record<Exclude<SizePreset, "custom">, GridShape> = {
  small: { columns: 4, rows: 3 },
  medium: { columns: 6, rows: 4 },
  large: { columns: 8, rows: 5 },
};

/**
 * Panneau de l'encoche en haut ou en bas de l'écran. À gauche ou à droite, la même
 * place tient en deux colonnes (voir `notchShape`). Petit tient la page proposée
 * au départ (l'heure et la musique).
 */
export const NOTCH_PRESETS: Record<Exclude<SizePreset, "custom">, GridShape> = {
  small: { columns: 4, rows: 1 },
  medium: { columns: 4, rows: 2 },
  large: { columns: 6, rows: 2 },
};

/** Bornes du format personnalisé de l'encoche (en haut ou en bas). */
export const NOTCH_CUSTOM_LIMITS = {
  columns: { min: 2, max: 10 },
  rows: { min: 1, max: 3 },
} as const;

export const DEFAULT_NOTCH_CUSTOM: GridShape = { columns: 4, rows: 2 };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Format personnalisé de l'encoche, ramené dans ses bornes. */
export function cleanNotchCustom(shape: Partial<GridShape> | undefined): GridShape {
  const { columns, rows } = NOTCH_CUSTOM_LIMITS;
  return {
    columns: clamp(shape?.columns ?? DEFAULT_NOTCH_CUSTOM.columns, columns.min, columns.max),
    rows: clamp(shape?.rows ?? DEFAULT_NOTCH_CUSTOM.rows, rows.min, rows.max),
  };
}

/** Grille de l'encoche en haut ou en bas de l'écran, pour un format. */
export function notchBand(preset: SizePreset, custom?: Partial<GridShape>): GridShape {
  return preset === "custom" ? cleanNotchCustom(custom) : NOTCH_PRESETS[preset];
}

/**
 * Grille du panneau de l'encoche sur un bord : en haut ou en bas, la bande du
 * format ; à gauche ou à droite, deux colonnes et autant de cases au total.
 */
export function notchShape(band: GridShape, vertical: boolean): GridShape {
  if (!vertical) return band;
  return { columns: 2, rows: Math.ceil((band.columns * band.rows) / 2) };
}

/** Taille en pixels de `count` cases, avec l'écart autour et entre elles. */
export function cellsToPixels(count: number, unit: number, gap: number): number {
  return count * unit + Math.max(0, count - 1) * gap + 2 * gap;
}

/** Nombre de cases entières qui tiennent dans `pixels` (au moins une). */
export function pixelsToCells(pixels: number, unit: number, gap: number): number {
  return Math.max(1, Math.floor((pixels - gap) / (unit + gap)));
}

/**
 * Les tuiles tiennent-elles dans la grille, rangées comme le fait le navigateur
 * (`grid-auto-flow: dense`) : chaque tuile prend le premier trou libre ?
 */
export function tilesFit(sizes: TileSize[], shape: GridShape): boolean {
  const used: boolean[][] = Array.from({ length: shape.rows }, () =>
    Array<boolean>(shape.columns).fill(false),
  );
  for (const size of sizes) {
    const span = TILE_SPANS[size];
    if (span.columns > shape.columns || span.rows > shape.rows) return false;
    let placed = false;
    for (let row = 0; row + span.rows <= shape.rows && !placed; row++) {
      for (let column = 0; column + span.columns <= shape.columns && !placed; column++) {
        let free = true;
        for (let r = row; r < row + span.rows && free; r++) {
          for (let c = column; c < column + span.columns && free; c++) free = !used[r][c];
        }
        if (!free) continue;
        for (let r = row; r < row + span.rows; r++) {
          for (let c = column; c < column + span.columns; c++) used[r][c] = true;
        }
        placed = true;
      }
    }
    if (!placed) return false;
  }
  return true;
}
