import { onEvent } from "../events";
import { logError } from "../logging";
import { settings } from "../modules/settings/state.svelte";
import { DOCK_EVENT, getDockStatus, type DockStatus } from ".";

/** État de l'ancrage, tenu à jour par les événements du Rust. */
export const dock = $state<DockStatus>({ edge: "none", expanded: false, refused: false });

const EDGES = new Set(["none", "top", "bottom", "left", "right"]);

function update(status: DockStatus) {
  if (!EDGES.has(status?.edge)) return;
  dock.edge = status.edge;
  dock.expanded = status.expanded === true;
  dock.refused = status.refused === true;
  // Le Rust a ancré la fenêtre lui-même (lâchée contre un bord) et l'a enregistré :
  // la copie de l'interface suit, pour que la section `window` reste à jour.
  if (!settings.config) return;
  settings.config.window.dock = status.edge;
  // Le Rust retient aussi ce bord comme dernier utilisé (bouton « Ancrer »).
  if (status.edge !== "none") settings.config.window.lastDock = status.edge;
}

/** Lit l'état de l'ancrage puis suit ses changements. Renvoie la fonction d'arrêt. */
export function watchDock(): () => void {
  const stop = onEvent<DockStatus>(DOCK_EVENT, update);
  getDockStatus()
    .then(update)
    .catch((e: unknown) => logError("ancrage", e));
  return stop;
}
