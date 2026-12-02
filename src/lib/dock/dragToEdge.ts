// Glisser l'encoche vers un autre bord de l'écran (issue #192).
//
// La fenêtre ancrée ne bouge pas pendant le glisser : sous Wayland, le bureau la
// tient collée au bord. L'interface suit donc le geste avec la capture du pointeur
// (les coordonnées restent données hors de la fenêtre tant que le bouton est
// enfoncé) et en déduit, au lâcher, le bord visé. Le réglage `window.dock` est
// ensuite changé : le Rust replace la fenêtre comme pour tout changement de bord.
import type { Action } from "svelte/action";
import type { DockEdge, RailEdge } from ".";

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Mouvement, en pixels, au-delà duquel un appui devient un glisser (sinon un clic). */
export const DRAG_THRESHOLD = 8;

/**
 * Sans la taille de l'écran : longueur du geste, en pixels, à partir de laquelle sa
 * direction désigne un bord.
 */
export const DIRECTION_LENGTH = 120;

/**
 * Position à l'écran d'un point `point` de la fenêtre ancrée au bord `edge`. La
 * fenêtre, de taille `viewport`, est collée à ce bord et centrée le long de lui
 * (comme le place le Rust) dans l'écran `screen`.
 */
export function toScreen(edge: RailEdge, point: Point, viewport: Size, screen: Size): Point {
  const centerX = (screen.width - viewport.width) / 2;
  const centerY = (screen.height - viewport.height) / 2;
  switch (edge) {
    case "top":
      return { x: centerX + point.x, y: point.y };
    case "bottom":
      return { x: centerX + point.x, y: screen.height - viewport.height + point.y };
    case "left":
      return { x: point.x, y: centerY + point.y };
    case "right":
      return { x: screen.width - viewport.width + point.x, y: centerY + point.y };
  }
}

/** Bord de l'écran `screen` le plus proche du point `at`. À égalité, `current` gagne. */
export function nearestEdge(at: Point, screen: Size, current: RailEdge): RailEdge {
  const distances: Record<RailEdge, number> = {
    top: Math.max(0, at.y),
    bottom: Math.max(0, screen.height - at.y),
    left: Math.max(0, at.x),
    right: Math.max(0, screen.width - at.x),
  };
  let best = current;
  for (const edge of ["top", "bottom", "left", "right"] as const) {
    if (distances[edge] < distances[best]) best = edge;
  }
  return best;
}

/** Bord désigné par la seule direction d'un geste `delta`, s'il est assez long. */
export function edgeFromDirection(delta: Point): RailEdge | null {
  if (Math.hypot(delta.x, delta.y) < DIRECTION_LENGTH) return null;
  if (Math.abs(delta.x) > Math.abs(delta.y)) return delta.x < 0 ? "left" : "right";
  return delta.y < 0 ? "top" : "bottom";
}

export interface Gesture {
  /** Bord actuel de l'encoche. */
  edge: DockEdge;
  /** Appui, puis position actuelle du pointeur, dans la fenêtre (pixels CSS). */
  start: Point;
  end: Point;
  /** Taille de la fenêtre ancrée. */
  viewport: Size;
  /** Taille de l'écran (zone de travail), ou rien si elle est inconnue. */
  screen?: Size;
}

/**
 * Bord visé par un glisser de l'encoche, ou `null` s'il ne change rien (bord actuel,
 * geste trop court). Avec la taille de l'écran : le bord le plus proche du point de
 * lâcher. Sans elle : la direction du geste.
 */
export function aimedEdge({ edge, start, end, viewport, screen }: Gesture): RailEdge | null {
  if (edge === "none") return null;
  const delta = { x: end.x - start.x, y: end.y - start.y };
  if (Math.hypot(delta.x, delta.y) < DRAG_THRESHOLD) return null;
  const known = screen && screen.width > 0 && screen.height > 0;
  const aimed = known
    ? nearestEdge(toScreen(edge, end, viewport, screen), screen, edge)
    : edgeFromDirection(delta);
  return aimed === edge ? null : aimed;
}

export interface DragToEdgeOptions {
  /** Bord actuel de l'encoche. */
  edge: DockEdge;
  /** Un glisser commence (`true`) ou finit (`false`) : le panneau doit rester ouvert. */
  onhold?: (held: boolean) => void;
  /** Bord visé pendant le glisser (`null` : aucun changement). */
  onaim?: (edge: RailEdge | null) => void;
  /** Encoche lâchée vers ce bord. */
  ondrop?: (edge: RailEdge) => void;
}

function screenSize(): Size | undefined {
  const screen = globalThis.screen;
  if (!screen?.availWidth || !screen.availHeight) return undefined;
  return { width: screen.availWidth, height: screen.availHeight };
}

/**
 * Rend l'élément (l'encoche) glissable vers un autre bord de l'écran. Un appui suivi
 * d'un mouvement de moins de `DRAG_THRESHOLD` pixels reste un clic ; au-delà, c'est
 * un glisser, et le clic qui suit le lâcher est avalé.
 */
export const dragToEdge: Action<HTMLElement, DragToEdgeOptions> = (node, initial) => {
  let options = initial;
  let start: Point | null = null;
  let pointer = -1;
  let dragging = false;
  let aimed: RailEdge | null = null;
  let swallowClick = false;

  const gesture = (event: PointerEvent): Gesture => ({
    edge: options.edge,
    start: start ?? { x: event.clientX, y: event.clientY },
    end: { x: event.clientX, y: event.clientY },
    viewport: { width: window.innerWidth, height: window.innerHeight },
    screen: screenSize(),
  });

  const aim = (edge: RailEdge | null) => {
    if (edge === aimed) return;
    aimed = edge;
    options.onaim?.(edge);
  };

  const stop = () => {
    if (dragging) {
      options.onhold?.(false);
      aim(null);
    }
    delete node.dataset.dragging;
    start = null;
    pointer = -1;
    dragging = false;
  };

  const down = (event: PointerEvent) => {
    if (event.button !== 0 || options.edge === "none") return;
    start = { x: event.clientX, y: event.clientY };
    pointer = event.pointerId;
    swallowClick = false;
    node.setPointerCapture?.(event.pointerId);
  };

  const move = (event: PointerEvent) => {
    if (!start || event.pointerId !== pointer) return;
    if (!dragging) {
      const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      if (distance < DRAG_THRESHOLD) return;
      dragging = true;
      node.dataset.dragging = "";
      options.onhold?.(true);
    }
    aim(aimedEdge(gesture(event)));
  };

  const up = (event: PointerEvent) => {
    if (!start || event.pointerId !== pointer) return;
    if (dragging) {
      // Le clic suit le lâcher dans la même tâche ; s'il ne vient pas (lâcher hors
      // de l'encoche), un clic au clavier plus tard ne doit pas être avalé.
      swallowClick = true;
      setTimeout(() => (swallowClick = false), 0);
      const edge = aimedEdge(gesture(event));
      stop();
      if (edge) options.ondrop?.(edge);
      return;
    }
    stop();
  };

  const cancel = (event: PointerEvent) => {
    if (event.pointerId === pointer) stop();
  };

  // Phase de capture : le clic d'un glisser n'atteint pas le gestionnaire du bouton.
  const click = (event: MouseEvent) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", cancel);
  node.addEventListener("lostpointercapture", cancel);
  node.addEventListener("click", click, true);

  return {
    update(next) {
      options = next;
    },
    destroy() {
      stop();
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", cancel);
      node.removeEventListener("lostpointercapture", cancel);
      node.removeEventListener("click", click, true);
    },
  };
};
