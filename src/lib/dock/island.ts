// Géométrie de l'encoche dessinée dans la fenêtre ancrée (voir DockedView.svelte).
import { BOUNCE_ROOM, NOTCH_DEPTH, NOTCH_EAR, NOTCH_LENGTH, type DockEdge } from ".";

export interface Size {
  width: number;
  height: number;
}

/** Ressorts de l'animation : l'ouverture rebondit un peu, la fermeture non. */
export const OPEN_SPRING = { stiffness: 0.12, damping: 0.45 };
export const CLOSE_SPRING = { stiffness: 0.35, damping: 0.95 };

function isVertical(edge: DockEdge): boolean {
  return edge === "left" || edge === "right";
}

/**
 * Taille de l'encoche repliée, sans ses oreilles. La fenêtre fait `length` pixels
 * le long du bord : les oreilles prennent `NOTCH_EAR` de chaque côté.
 */
export function foldedSize(edge: DockEdge, length = NOTCH_LENGTH): Size {
  const along = length - 2 * NOTCH_EAR;
  return isVertical(edge)
    ? { width: NOTCH_DEPTH, height: along }
    : { width: along, height: NOTCH_DEPTH };
}

/**
 * Taille de l'encoche ouverte dans une fenêtre de `viewport` : toute la fenêtre,
 * moins les oreilles et la marge du rebond. Jamais plus petite que repliée.
 */
export function openSize(edge: DockEdge, viewport: Size): Size {
  const folded = foldedSize(edge);
  const ears = 2 * NOTCH_EAR;
  const size = isVertical(edge)
    ? { width: viewport.width - BOUNCE_ROOM, height: viewport.height - ears - BOUNCE_ROOM }
    : { width: viewport.width - ears - BOUNCE_ROOM, height: viewport.height - BOUNCE_ROOM };
  return {
    width: Math.max(folded.width, size.width),
    height: Math.max(folded.height, size.height),
  };
}

/** Taille de fenêtre à demander au Rust pour afficher un panneau de `panel`. */
export function windowForPanel(edge: DockEdge, panel: Size): Size {
  const ears = 2 * NOTCH_EAR;
  return isVertical(edge)
    ? { width: panel.width + BOUNCE_ROOM, height: panel.height + ears + BOUNCE_ROOM }
    : { width: panel.width + ears + BOUNCE_ROOM, height: panel.height + BOUNCE_ROOM };
}

/** Rayon des coins tournés vers l'écran : il grandit avec la profondeur de l'encoche. */
export const CORNER_MIN = 14;
export const CORNER_MAX = 28;
/** Les épaules descendent un peu plus bas que la largeur des oreilles : courbe plus douce. */
const SHOULDER_DROP = 1.4;
/** Poignées des courbes de Bézier, en part du rayon (0,55 donnerait un quart de cercle). */
const SHOULDER_PULL = 0.6;
const CORNER_PULL = 0.62;

/**
 * Contour de l'encoche, oreilles comprises, en un seul tracé SVG fermé.
 *
 * `size` est la taille de l'encoche sans ses oreilles (celle de `.island`) ; le
 * tracé occupe une boîte allongée de `ear` de chaque côté le long du bord, avec
 * l'origine en haut à gauche de cette boîte. Il part du bord de l'écran, descend
 * par une épaule arrondie, longe le fond par deux coins arrondis et remonte par
 * l'autre épaule : un contour continu que l'on peut aussi suivre d'un trait.
 */
export function notchPath(edge: DockEdge, size: Size, ear = NOTCH_EAR): string {
  const vertical = isVertical(edge);
  // Repère local : `u` le long du bord, `v` vers l'intérieur de l'écran.
  const length = (vertical ? size.height : size.width) + 2 * ear;
  const depth = vertical ? size.width : size.height;
  const inner = length - 2 * ear;

  const shoulder = Math.min(ear * SHOULDER_DROP, depth / 2);
  const corner = Math.max(
    0,
    Math.min(Math.max(CORNER_MIN, depth * 0.45), CORNER_MAX, depth - shoulder, inner / 2),
  );

  const point = (u: number, v: number): string => {
    let x: number;
    let y: number;
    if (edge === "left") [x, y] = [v, u];
    else if (edge === "right") [x, y] = [depth - v, u];
    else if (edge === "bottom") [x, y] = [u, depth - v];
    else [x, y] = [u, v];
    return `${round(x)} ${round(y)}`;
  };
  const curve = (...points: [number, number][]) =>
    `C ${points.map(([u, v]) => point(u, v)).join(", ")}`;

  const a = ear; // début de l'encoche, après l'oreille
  const b = length - ear; // fin de l'encoche, avant l'oreille
  const s = shoulder;
  const r = corner;
  const k = SHOULDER_PULL;
  const c = CORNER_PULL;

  return [
    `M ${point(0, 0)}`,
    curve([a * k, 0], [a, s * (1 - k)], [a, s]),
    `L ${point(a, depth - r)}`,
    curve([a, depth - r * (1 - c)], [a + r * (1 - c), depth], [a + r, depth]),
    `L ${point(b - r, depth)}`,
    curve([b - r * (1 - c), depth], [b, depth - r * (1 - c)], [b, depth - r]),
    `L ${point(b, s)}`,
    curve([b, s * (1 - k)], [length - a * k, 0], [length, 0]),
    "Z",
  ].join(" ");
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
