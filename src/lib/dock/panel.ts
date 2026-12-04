// Taille du panneau ouvert d'une fenêtre ancrée, d'après le format de l'encoche.
import { cellsToPixels, cellUnit, type GridShape } from "../grid/sizes";
import { NOTCH_DEPTH, type DockEdge } from ".";

/** Côté d'une case de la grille et écart entre les cases (voir `theme.css`). */
export const TILE_UNIT = 140;
export const TILE_GAP = 12;
/**
 * Bande du panneau collée au bord de l'écran, à la place de l'encoche repliée
 * (pas de rail : seule la page de l'encoche s'affiche). Épaisseur de l'encoche :
 * en hauteur en haut ou en bas, en largeur à gauche ou à droite.
 */
export const PANEL_BAR = NOTCH_DEPTH;

/** Disposition du panneau : grille de `columns` × `rows` cases, taille en pixels. */
export interface PanelLayout {
  columns: number;
  rows: number;
  width: number;
  height: number;
}

function cells(count: number): number {
  return cellsToPixels(count, cellUnit(TILE_UNIT, TILE_GAP), TILE_GAP);
}

/**
 * Disposition du panneau d'une fenêtre ancrée au bord `edge`, d'après la grille du
 * format choisi (voir `notchShape` dans `grid/sizes.ts`) : sa place est fixe, que
 * la page soit pleine ou non. Elle ne dépasse pas l'écran (`maxWidth` × `maxHeight`
 * pixels) : des colonnes ou des lignes sont retirées s'il le faut.
 */
export function panelLayout(
  shape: GridShape,
  edge: DockEdge,
  maxWidth = Number.POSITIVE_INFINITY,
  maxHeight = Number.POSITIVE_INFINITY,
): PanelLayout {
  const side = edge === "left" || edge === "right";
  const barWidth = side ? PANEL_BAR : 0;
  const barHeight = side ? 0 : PANEL_BAR;
  let { columns, rows } = shape;
  while (columns > 2 && barWidth + cells(columns) > maxWidth) columns--;
  while (rows > 1 && barHeight + cells(rows) > maxHeight) rows--;
  return {
    columns,
    rows,
    width: barWidth + cells(columns),
    height: barHeight + cells(rows),
  };
}
