// Lanceur de scripts : lancer une commande perso d'un bouton de tuile.
// Voir src-tauri/src/modules/scripts.
import { call } from "../../tauri";

/** Un script de la tuile, tel qu'enregistré dans la configuration. */
export interface Script {
  id: string;
  /** Nom affiché sous la touche. */
  name: string;
  /** Programme ou commande (chemin, ou nom cherché dans le PATH comme `git`). */
  command: string;
  /** Arguments, comme sur une ligne de commande. */
  args?: string;
}

/** Lance le script. Rien n'est lancé sans cet appel (un clic). */
export function runScript(script: Script): Promise<void> {
  return call("scripts_run", { program: script.command, args: script.args ?? "" });
}
