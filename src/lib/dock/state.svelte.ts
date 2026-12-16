import { onEvent } from "../events";
import { logError } from "../logging";
import { settings } from "../modules/settings/state.svelte";
import { DOCK_EDGE_LABELS, DOCK_EVENT, getDockStatus, type DockStatus } from ".";

/** État de l'ancrage, tenu à jour par les événements du Rust. */
export const dock = $state<DockStatus>({
  edge: "none",
  expanded: false,
  refused: false,
  gliding: false,
});

/** État de l'ancrage lu au moins une fois (voir `dockKnown`). */
let known = $state(false);

/**
 * Vrai une fois l'état de l'ancrage reçu du Rust. Avant, `dock.edge` vaut `none`
 * même si la fenêtre démarre en encoche : il ne faut pas la traiter en fenêtre normale.
 */
export function dockKnown(): boolean {
  return known;
}

const EDGES = new Set<string>(Object.keys(DOCK_EDGE_LABELS));

function update(status: DockStatus) {
  if (!EDGES.has(status?.edge)) return;
  known = true;
  dock.edge = status.edge;
  dock.expanded = status.expanded === true;
  dock.refused = status.refused === true;
  dock.gliding = status.gliding === true;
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
    .catch((e: unknown) => {
      // État illisible : la fenêtre reste traitée en fenêtre normale.
      known = true;
      return logError("ancrage", e);
    });
  return stop;
}
