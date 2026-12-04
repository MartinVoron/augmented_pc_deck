// Grille de la fenêtre normale : combien de cases y tiennent, et format choisi
// (Petit, Moyen, Grand) appliqué à la taille de la fenêtre.
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { logError } from "../logging";
import {
  autoColumns,
  cellsToPixels,
  cellUnit,
  pixelsToCells,
  WINDOW_PRESETS,
  type GridShape,
  type SizePreset,
} from "./sizes";

/**
 * Cases entières qui tiennent dans la zone des tuiles de la fenêtre normale
 * (0 × 0 tant qu'elle n'est pas mesurée). Une page pleine refuse une nouvelle tuile.
 */
export const windowGrid: GridShape = $state({ columns: 0, rows: 0 });

/** Côté d'une case et écart entre les cases, lus dans le thème affiché. */
export function tileMetrics(): { unit: number; gap: number } {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: number) =>
    Number.parseFloat(style.getPropertyValue(name)) || fallback;
  const gap = read("--tile-gap", 12);
  return { unit: cellUnit(read("--tile-unit", 140), gap), gap };
}

/**
 * Zone des tuiles : l'élément qui défile (`content`), moins `reserved` pixels en
 * bas (le pied de page).
 */
export interface GridArea {
  content: HTMLElement;
  reserved: number;
}

/** Mesure la grille de la fenêtre normale. */
export function measureGrid({ content, reserved }: GridArea): void {
  const { unit, gap } = tileMetrics();
  windowGrid.columns = autoColumns(content.clientWidth, unit, gap);
  windowGrid.rows = pixelsToCells(content.clientHeight - reserved, unit, gap);
}

/**
 * Taille de fenêtre (en pixels logiques) pour un format : la place autour de la
 * grille (barre de titre, rail, pied de page) plus les cases du format, sans
 * dépasser l'écran (`maxWidth` × `maxHeight`) : des cases sont retirées s'il le faut.
 */
export function windowSizeFor(
  preset: Exclude<SizePreset, "custom">,
  around: { width: number; height: number },
  metrics: { unit: number; gap: number },
  maxWidth = Number.POSITIVE_INFINITY,
  maxHeight = Number.POSITIVE_INFINITY,
): { width: number; height: number; shape: GridShape } {
  const { unit, gap } = metrics;
  let { columns, rows } = WINDOW_PRESETS[preset];
  const width = (n: number) => around.width + cellsToPixels(n, unit, gap);
  const height = (n: number) => around.height + cellsToPixels(n, unit, gap);
  while (columns > 2 && width(columns) > maxWidth) columns--;
  while (rows > 1 && height(rows) > maxHeight) rows--;
  return { width: width(columns), height: height(rows), shape: { columns, rows } };
}

/**
 * Applique le format à la fenêtre : Petit, Moyen ou Grand fixent sa taille (elle
 * ne se redimensionne plus à la main) ; Personnalisé la laisse libre.
 */
export async function applyWindowPreset(preset: SizePreset, area: GridArea): Promise<void> {
  try {
    const window = getCurrentWindow();
    if (preset === "custom") {
      await window.setResizable(true);
      return;
    }
    const around = {
      width: globalThis.innerWidth - area.content.clientWidth,
      height: globalThis.innerHeight - area.content.clientHeight + area.reserved,
    };
    const size = windowSizeFor(
      preset,
      around,
      tileMetrics(),
      globalThis.screen?.availWidth || undefined,
      globalThis.screen?.availHeight || undefined,
    );
    await window.setSize(new LogicalSize(Math.round(size.width), Math.round(size.height)));
    await window.setResizable(false);
  } catch (e) {
    void logError("taille de la fenêtre", e);
  }
}
