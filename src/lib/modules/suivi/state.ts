// Enregistrement du suivi du temps dans la configuration de la tuile.
import { updateTile } from "../../grid/state";
import type { SuiviState } from ".";

/** Applique une modification du suivi d'une tuile et l'enregistre. */
export function updateSuivi(
  tileId: string,
  change: (state: SuiviState) => SuiviState,
): Promise<void> {
  return updateTile(tileId, (tile) => {
    const next = change({ projects: tile.projects ?? [], tracking: tile.tracking ?? null });
    tile.projects = next.projects;
    tile.tracking = next.tracking;
  });
}
