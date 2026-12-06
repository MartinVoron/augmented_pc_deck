// Enregistrement des habitudes d'une tuile dans la configuration partagée.
import type { Habit } from ".";
import { updateTile } from "../../grid/state";

/** Modifie la liste des habitudes d'une tuile et l'enregistre. */
export function updateHabits(tileId: string, change: (habits: Habit[]) => Habit[]): Promise<void> {
  return updateTile(tileId, (tile) => (tile.habits = change(tile.habits ?? [])));
}
