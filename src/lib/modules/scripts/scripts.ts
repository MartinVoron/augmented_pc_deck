// Modifications de la liste des scripts d'une tuile (fonctions pures, et enregistrement).
import { updateTile } from "../../grid/state";
import type { Script } from ".";

/** Identifiant libre pour un nouveau script. */
export function newScriptId(scripts: Script[]): string {
  let n = scripts.length + 1;
  while (scripts.some((s) => s.id === `script-${n}`)) n++;
  return `script-${n}`;
}

/** Ajoute un script, ou remplace celui qui a le même identifiant. */
export function saveScript(scripts: Script[], script: Script): Script[] {
  const clean: Script = {
    id: script.id,
    name: script.name.trim(),
    command: script.command.trim(),
  };
  if (script.args?.trim()) clean.args = script.args.trim();
  return scripts.some((s) => s.id === clean.id)
    ? scripts.map((s) => (s.id === clean.id ? clean : s))
    : [...scripts, clean];
}

export function removeScript(scripts: Script[], id: string): Script[] {
  return scripts.filter((s) => s.id !== id);
}

/** Modifie la liste des scripts d'une tuile et l'enregistre. */
export function updateScripts(
  tileId: string,
  change: (scripts: Script[]) => Script[],
): Promise<void> {
  return updateTile(tileId, (tile) => (tile.scripts = change(tile.scripts ?? [])));
}
