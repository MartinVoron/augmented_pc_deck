// Fenêtres : ranger la fenêtre active sur une moitié ou un quart de l'écran.
import { call } from "../../tauri";

/** Position de rangement, nommée comme côté Rust (`SnapPosition`). */
export type SnapPosition =
  "left" | "right" | "top" | "bottom" | "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

/** Libellé accessible de chaque position. */
export const SNAP_LABELS: Record<SnapPosition, string> = {
  left: "Moitié gauche",
  right: "Moitié droite",
  top: "Moitié haute",
  bottom: "Moitié basse",
  topLeft: "Quart haut gauche",
  topRight: "Quart haut droit",
  bottomLeft: "Quart bas gauche",
  bottomRight: "Quart bas droit",
};

/** Range la dernière fenêtre active hors du tableau de bord. */
export function snapWindow(position: SnapPosition): Promise<void> {
  return call("fenetres_snap", { position });
}
