// Enregistrement du texte du bloc-notes dans la configuration de la tuile.
import { updateTile } from "../../grid/state";

/** Remplace le texte du bloc-notes d'une tuile et l'enregistre. */
export function updateNotesTile(tileId: string, note: string): Promise<void> {
  return updateTile(tileId, (tile) => (tile.note = note));
}
