// Ancrage de la fenêtre en encoche sur un bord de l'écran (voir src-tauri/src/dock.rs).
import { call } from "../tauri";

/** Bord de l'écran où la fenêtre est ancrée (`none` : fenêtre normale). */
export type DockEdge =
  | "none"
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

/** Bord ou coin où se place le rail des pages : celui de l'encoche, à gauche en fenêtre normale. */
export type RailEdge = Exclude<DockEdge, "none">;

/** Nom de chaque bord et coin, pour les paramètres. */
export const DOCK_EDGE_LABELS: Record<DockEdge, string> = {
  none: "Non, fenêtre normale",
  top: "En haut",
  bottom: "En bas",
  left: "À gauche",
  right: "À droite",
  "top-left": "Coin haut-gauche",
  "top-right": "Coin haut-droit",
  "bottom-left": "Coin bas-gauche",
  "bottom-right": "Coin bas-droit",
};

/** Apparence de l'encoche repliée : noire avec le logo, ou entièrement noire. */
export type NotchStyle = "logo" | "black";

/** État de l'ancrage, envoyé par le Rust à chaque changement. */
export interface DockStatus {
  edge: DockEdge;
  /** Panneau ouvert (la souris est dessus) ; sinon, encoche repliée. */
  expanded: boolean;
  /**
   * Le bureau a refusé de placer l'encoche contre le bord de l'écran : la fenêtre
   * est revenue en fenêtre normale.
   */
  refused?: boolean;
  /** Fermeture en cours : l'application glisse jusqu'à la page de l'encoche. */
  gliding?: boolean;
}

/** Événement envoyé par le Rust quand l'ancrage change. */
export const DOCK_EVENT = "dock-state";

/** Taille de l'encoche repliée, en pixels : longueur le long du bord, profondeur. */
export const NOTCH_LENGTH = 260;
export const NOTCH_DEPTH = 32;
/** Côté de l'encoche de coin (carrée), comme NOTCH_CORNER côté Rust. */
export const NOTCH_CORNER = 160;

/**
 * Taille des « oreilles » de l'encoche : les épaules évasées qui la raccordent au
 * bord de l'écran (forme « bosse douce »). Elles prennent place de chaque côté.
 */
export const NOTCH_EAR = 42;
/** Oreilles de l'encoche ouverte : la forme de base, petits coins creusés. */
export const NOTCH_OPEN_EAR = 10;
/** Marge laissée autour du panneau pour que le rebond du ressort ne soit pas coupé. */
export const BOUNCE_ROOM = 16;

/** Lit l'état actuel de l'ancrage. */
export function getDockStatus(): Promise<DockStatus> {
  return call("dock_status");
}

/** Transmet le mouvement réduit du système au Rust : l'encoche saute alors d'une place à l'autre. */
export function setReduceMotion(reduced: boolean): Promise<void> {
  return call("reduce_motion", { reduced });
}

/**
 * Garde le panneau ouvert (`true`) pendant que l'encoche est glissée vers un autre
 * bord : la souris en sort sans le replier. `false` rend la main au suivi de la souris.
 */
export function setDockHold(held: boolean): Promise<void> {
  return call("dock_hold", { held });
}

/** Longueur de l'encoche repliée quand elle montre une activité en direct. */
export const NOTCH_ACTIVE_LENGTH = 400;

/** Donne au Rust la longueur de l'encoche repliée, en pixels logiques. */
export function setDockNotch(length: number): Promise<void> {
  return call("dock_set_notch", { length });
}

/**
 * Donne au Rust la taille du panneau ouvert, en pixels logiques. Il la réduit
 * à la taille de l'écran si besoin.
 */
export function setDockPanel(width: number, height: number): Promise<void> {
  return call("dock_set_panel", { width, height });
}

/**
 * Dit au Rust si la souris est dans la fenêtre ancrée. Sous Linux, il ne peut pas
 * suivre la souris lui-même : c'est ce qui ouvre et replie le panneau.
 */
export function setDockPointer(inside: boolean): Promise<void> {
  return call("dock_pointer", { inside });
}

/**
 * Replie le panneau ouvert tout de suite (Échap). Il ne se rouvre qu'après une
 * sortie de la souris.
 */
export function collapseDock(): Promise<void> {
  return call("dock_collapse");
}
