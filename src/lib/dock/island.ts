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

/**
 * Forme « bosse douce » : chaque côté est une courbe en S. L'épaule (dans
 * l'oreille) part à plat du bord de l'écran et descend jusqu'à mi-profondeur de
 * l'encoche repliée ; le coin du fond (dans l'encoche) se couche à plat sur le
 * fond. Ouverte, un flanc droit les sépare et le coin se creuse jusqu'à
 * `CORNER_MAX`.
 */
export const CORNER_MAX = 40;
/** Poignée le long du bord : grande, pour que l'épaule et le coin s'étalent. */
const ALONG_PULL = 0.68;
/** Poignée vers l'intérieur : petite, le S se redresse franchement au milieu. */
const DEPTH_PULL = 0.1;

/**
 * Contour de l'encoche, oreilles comprises, en un seul tracé SVG fermé.
 *
 * `size` est la taille de l'encoche sans ses oreilles (celle de `.island`) ; le
 * tracé occupe une boîte allongée de `ear` de chaque côté le long du bord, avec
 * l'origine en haut à gauche de cette boîte. Il part du bord de l'écran, descend
 * par une épaule évasée, longe le fond entre deux coins arrondis et remonte par
 * l'autre épaule : un contour continu que l'on peut aussi suivre d'un trait.
 */
export function notchPath(edge: DockEdge, size: Size, ear = NOTCH_EAR): string {
  const vertical = isVertical(edge);
  // Repère local : `u` le long du bord, `v` vers l'intérieur de l'écran.
  const length = (vertical ? size.height : size.width) + 2 * ear;
  const depth = vertical ? size.width : size.height;
  const inner = length - 2 * ear;

  // Épaule : de l'écran à mi-profondeur de l'encoche repliée.
  const shoulder = Math.min(NOTCH_DEPTH / 2, depth / 2);
  // Coin du fond, plus large que haut : il prolonge le S de l'épaule.
  const cornerAlong = Math.max(0, Math.min(ear, inner / 2));
  const cornerDepth = Math.max(0, Math.min(depth - shoulder, CORNER_MAX));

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
  const rx = cornerAlong;
  const ry = cornerDepth;
  const k = ALONG_PULL;
  const q = DEPTH_PULL;

  return [
    `M ${point(0, 0)}`,
    curve([a * k, 0], [a, s * (1 - q)], [a, s]),
    `L ${point(a, depth - ry)}`,
    curve([a, depth - ry * (1 - q)], [a + rx * (1 - k), depth], [a + rx, depth]),
    `L ${point(b - rx, depth)}`,
    curve([b - rx * (1 - k), depth], [b, depth - ry * (1 - q)], [b, depth - ry]),
    `L ${point(b, s)}`,
    curve([b, s * (1 - q)], [length - a * k, 0], [length, 0]),
    "Z",
  ].join(" ");
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
