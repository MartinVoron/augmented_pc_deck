// Géométrie de l'encoche dessinée dans la fenêtre ancrée (voir DockedView.svelte).
import {
  BOUNCE_ROOM,
  NOTCH_CORNER,
  NOTCH_DEPTH,
  NOTCH_EAR,
  NOTCH_LENGTH,
  NOTCH_OPEN_EAR,
  type DockEdge,
} from ".";

export interface Size {
  width: number;
  height: number;
}

/** Ressorts de l'animation : l'ouverture rebondit un peu, la fermeture non. */
export const OPEN_SPRING = { stiffness: 0.12, damping: 0.45 };
export const CLOSE_SPRING = { stiffness: 0.12, damping: 0.95 };

function isVertical(edge: DockEdge): boolean {
  return edge === "left" || edge === "right";
}

/**
 * Taille de l'encoche repliée, sans ses oreilles. La fenêtre fait `length` pixels
 * le long du bord : les oreilles prennent `NOTCH_EAR` de chaque côté.
 */
export function foldedSize(edge: DockEdge, length = NOTCH_LENGTH): Size {
  if (edge.includes("-")) return { width: NOTCH_CORNER, height: NOTCH_CORNER };
  const along = length - 2 * NOTCH_EAR;
  return isVertical(edge)
    ? { width: NOTCH_DEPTH, height: along }
    : { width: along, height: NOTCH_DEPTH };
}

/**
 * Taille de l'encoche ouverte dans une fenêtre de `viewport` : toute la fenêtre,
 * moins les oreilles ouvertes (`NOTCH_OPEN_EAR`) et la marge du rebond. Jamais plus petite que repliée.
 */
export function openSize(edge: DockEdge, viewport: Size): Size {
  const folded = foldedSize(edge);
  const ears = 2 * NOTCH_OPEN_EAR;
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
  const ears = 2 * NOTCH_OPEN_EAR;
  return isVertical(edge)
    ? { width: panel.width + BOUNCE_ROOM, height: panel.height + ears + BOUNCE_ROOM }
    : { width: panel.width + ears + BOUNCE_ROOM, height: panel.height + BOUNCE_ROOM };
}

/**
 * Boîte du tracé `notchPath` pour une zone de `size` (sans oreilles) : elle déborde
 * de `earFor` de chaque côté le long du bord. Les coins n'ont pas d'oreilles.
 */
export function outlineSize(edge: DockEdge, size: Size): Size {
  if (edge.includes("-")) return size;
  const ear = earFor(edge, size);
  return isVertical(edge)
    ? { width: size.width, height: size.height + 2 * ear }
    : { width: size.width + 2 * ear, height: size.height };
}

/**
 * Forme de l'encoche. Repliée, « bosse douce » : chaque côté est une courbe en S,
 * l'épaule (dans l'oreille) part à plat du bord de l'écran, croise l'inflexion en
 * pente au bord de l'encoche, puis le coin se couche à plat sur le fond. Ouverte,
 * la forme de base : petites oreilles creusées, flancs droits et coins du fond de
 * `CORNER_OPEN`. Entre les deux, la pente se redresse et les courbes se raccordent
 * toujours avec la même tangente : le contour reste lisse, à toutes les tailles.
 */
export const CORNER_OPEN = 28;
/** Profondeur à partir de laquelle l'encoche a sa forme ouverte. */
const OPEN_FROM = 96;
/** Pente du S replié à son inflexion : tant le long du bord pour 1 vers l'intérieur. */
const FOLDED_SLOPE = 0.8;
/** Épaule et coin de l'encoche repliée, le long de la profondeur. */
const FOLDED_BEND = NOTCH_DEPTH / 2;

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/** Avancée de 0 (repliée) à 1 (ouverte), d'après la profondeur de l'encoche. */
function openness(depth: number): number {
  return Math.min(1, Math.max(0, (depth - NOTCH_DEPTH) / (OPEN_FROM - NOTCH_DEPTH)));
}

/** Largeur des oreilles pour une encoche de cette taille (suit l'ouverture). */
export function earFor(edge: DockEdge, size: Size): number {
  const depth = isVertical(edge) ? size.width : size.height;
  return lerp(NOTCH_EAR, NOTCH_OPEN_EAR, openness(depth));
}

type Point = [number, number];

/** Épaisseur des bandes de l'encoche de coin en L, rayon du coin intérieur, rayon des bouts. */
const CORNER_BAND = 32;
const CORNER_TIP = 22;
/** Longueur des bras de l'encoche de coin, le long de chaque bord. */
const CORNER_ARM = 120;
/** Rayon du coin intérieur de l'encoche de coin ouverte. */
const CORNER_OPEN_RADIUS = 28;

/**
 * Encoche dans un coin : deux bandes en L collées aux deux bords (épaisseur
 * `CORNER_BAND`), bouts arrondis, et un coin intérieur creusé en arc de rayon
 * `CORNER_BAND`. Tracé dans le repère du coin haut-gauche, puis mis en miroir :
 * le balayage de l'arc s'inverse avec chaque miroir.
 */
function cornerLocal(edge: DockEdge, size: Size) {
  const W = Math.min(CORNER_ARM, size.width);
  const H = Math.min(CORNER_ARM, size.height);
  const T = CORNER_BAND;
  const r = CORNER_TIP;
  const top = edge === "top-left" || edge === "top-right";
  const left = edge === "top-left" || edge === "bottom-left";
  // Miroir d'après la boîte entière : l'encoche reste collée au coin.
  const fx = (x: number): number => (left ? x : size.width - x);
  const fy = (y: number): number => (top ? y : size.height - y);
  const p = (x: number, y: number): string => `${round(fx(x))} ${round(fy(y))}`;
  return { W, H, T, r, p, sweep: left === top ? 0 : 1 };
}

function cornerPath(edge: DockEdge, size: Size): string {
  // Encoche ouverte : toute la boîte du panneau, coin intérieur arrondi. Le L ne
  // vaut que replié, sinon il découpe le panneau (`.body` a un clip-path).
  if (size.width > NOTCH_CORNER || size.height > NOTCH_CORNER) {
    const p = (x: number, y: number): string =>
      `${round(edge.includes("left") ? x : size.width - x)} ${round(edge.startsWith("top") ? y : size.height - y)}`;
    const R = CORNER_OPEN_RADIUS;
    return [
      `M ${p(0, 0)}`,
      `L ${p(size.width, 0)}`,
      `L ${p(size.width, size.height - R)}`,
      `Q ${p(size.width, size.height)} ${p(size.width - R, size.height)}`,
      `L ${p(0, size.height)}`,
      "Z",
    ].join(" ");
  }
  const { W, H, T, r, p, sweep } = cornerLocal(edge, size);
  return [
    `M ${p(0, 0)}`,
    `L ${p(W, 0)}`,
    `L ${p(W, T - r)}`,
    `Q ${p(W, T)} ${p(W - r, T)}`,
    `L ${p(T + T, T)}`,
    `A ${T} ${T} 0 0 ${sweep} ${p(T, T + T)}`,
    `L ${p(T, H - r)}`,
    `Q ${p(T, H)} ${p(T - r, H)}`,
    `L ${p(0, H)}`,
    "Z",
  ].join(" ");
}

/**
 * Trait de l'avancement musique : l'arc seul pour une encoche de coin (pas les
 * bords de l'écran), sinon le contour sans sa fermeture.
 */
export function notchTrace(edge: DockEdge, size: Size): string {
  if (!edge.includes("-")) return notchPath(edge, size).replace(/\s*Z\s*$/, "");
  // Encoche ouverte : pas d'arc à suivre, le trait disparaît.
  if (size.width > NOTCH_CORNER || size.height > NOTCH_CORNER) return "";
  const { W, H, T, r, p, sweep } = cornerLocal(edge, size);
  return [
    `M ${p(W - r, T)}`,
    `L ${p(T + T, T)}`,
    `A ${T} ${T} 0 0 ${sweep} ${p(T, T + T)}`,
    `L ${p(T, H - r)}`,
    `Q ${p(T, H)} ${p(T - r, H)}`,
  ].join(" ");
}

/**
 * Contour de l'encoche, oreilles comprises, en un seul tracé SVG fermé.
 *
 * `size` est la taille de l'encoche sans ses oreilles (celle de `.island`) ; le
 * tracé occupe une boîte allongée de `earFor(edge, size)` de chaque côté le long
 * du bord, avec l'origine en haut à gauche de cette boîte. Il part du bord de
 * l'écran, descend par une épaule évasée, longe le fond entre deux coins arrondis
 * et remonte par l'autre épaule : un contour continu, sans cassure, que l'on peut
 * aussi suivre d'un trait.
 */
export function notchPath(edge: DockEdge, size: Size): string {
  if (edge.includes("-")) return cornerPath(edge, size);
  const vertical = isVertical(edge);
  const depth = vertical ? size.width : size.height;
  const inner = vertical ? size.height : size.width;
  const t = openness(depth);
  const ear = lerp(NOTCH_EAR, NOTCH_OPEN_EAR, t);
  const length = inner + 2 * ear;

  // Repère local : `u` le long du bord, `v` vers l'intérieur de l'écran.
  // Tangente à l'inflexion, de pente `slope` (0 : flanc droit).
  const slope = lerp(FOLDED_SLOPE, 0, t);
  const along = (from: Point, reach: number): Point => [from[0] + slope * reach, from[1] + reach];
  // Inflexion au bord de l'encoche, après l'épaule.
  const shoulder = Math.min(lerp(FOLDED_BEND, NOTCH_OPEN_EAR, t), depth / 2);
  const bend: Point = [ear, shoulder];
  // Coin du fond : sa hauteur et sa largeur.
  const cornerDepth = Math.min(lerp(FOLDED_BEND, CORNER_OPEN, t), depth - shoulder);
  const cornerAlong = Math.min(lerp(NOTCH_EAR, CORNER_OPEN, t), inner / 2);
  // Flanc : de l'inflexion jusqu'au coin, en suivant la tangente.
  const side = along(bend, depth - cornerDepth - shoulder);
  const bottom: Point = [side[0] + cornerAlong, depth];

  const start: Point[] = [
    [ear * 0.55, 0],
    along(bend, -shoulder * 0.5),
    bend,
    side,
    along(side, cornerDepth * 0.5),
    [bottom[0] - cornerAlong * 0.5, depth],
    bottom,
  ];
  const end = [...start].reverse().map(([u, v]): Point => [length - u, v]);

  const point = ([u, v]: Point): string => {
    let x: number;
    let y: number;
    if (edge === "left") [x, y] = [v, u];
    else if (edge === "right") [x, y] = [depth - v, u];
    else if (edge === "bottom") [x, y] = [u, depth - v];
    else [x, y] = [u, v];
    return `${round(x)} ${round(y)}`;
  };
  const curve = (...points: Point[]) => `C ${points.map(point).join(", ")}`;

  const [s1, s2, s3, flank, k1, k2, k3] = start;
  const [m3, m2, m1, mflank, n3, n2, n1] = end;
  return [
    `M ${point([0, 0])}`,
    curve(s1, s2, s3),
    `L ${point(flank)}`,
    curve(k1, k2, k3),
    `L ${point(m3)}`,
    curve(m2, m1, mflank),
    `L ${point(n3)}`,
    curve(n2, n1, [length, 0]),
    "Z",
  ].join(" ");
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
