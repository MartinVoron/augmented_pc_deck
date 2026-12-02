// Raccourci clavier global qui ouvre ou replie l'encoche (voir src-tauri/src/shortcut.rs).
import { call } from "./tauri";

/** Raccourci par défaut, au format du greffon Tauri. */
export const DEFAULT_SHORTCUT = "Ctrl+Alt+Space";

/**
 * État du raccourci : actif, aucun, déjà pris par une autre application, illisible,
 * ou impossible ici (Wayland : le bureau doit lancer `command`).
 */
export type Registration = "active" | "disabled" | "taken" | "invalid" | "unavailable";

export interface ShortcutStatus {
  state: Registration;
  /** Commande qui ouvre ou replie l'encoche, à lier dans les raccourcis du bureau. */
  command: string;
}

/** Lit l'état du raccourci enregistré par le Rust. */
export function getShortcutStatus(): Promise<ShortcutStatus> {
  return call("shortcut_status");
}

/** Touches de modification seules : elles ne font pas un raccourci. */
const MODIFIER_CODES = /^(Control|Alt|Shift|Meta|OS)(Left|Right)?$/;
const FUNCTION_KEY = /^F([1-9]|1\d|2[0-4])$/;

/**
 * Raccourci au format du greffon (`Ctrl+Alt+Space`) d'après une touche pressée,
 * ou `null` si ce n'est pas encore un raccourci : touche de modification seule, ou
 * touche ordinaire sans Ctrl, Alt ni Windows (les touches F1 à F24 suffisent seules).
 * La touche physique (`code`) est gardée : le raccourci ne dépend pas de la
 * disposition du clavier.
 */
export function shortcutFromEvent(
  event: Pick<KeyboardEvent, "code" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey">,
): string | null {
  const code = event.code;
  if (!code || MODIFIER_CODES.test(code)) return null;
  const key = code.replace(/^Key(?=[A-Z]$)/, "").replace(/^Digit(?=\d$)/, "");
  if (!event.ctrlKey && !event.altKey && !event.metaKey && !FUNCTION_KEY.test(key)) {
    return null;
  }
  const parts = [
    event.ctrlKey && "Ctrl",
    event.altKey && "Alt",
    event.shiftKey && "Shift",
    event.metaKey && "Super",
    key,
  ];
  return parts.filter(Boolean).join("+");
}

/** Noms des touches en français, pour l'affichage. */
const KEY_NAMES: Record<string, string> = {
  Shift: "Maj",
  Super: "Win",
  Space: "Espace",
  Enter: "Entrée",
  Backspace: "Retour arrière",
  Delete: "Suppr",
  Insert: "Inser",
  Escape: "Échap",
  Tab: "Tab",
  PageUp: "Page préc.",
  PageDown: "Page suiv.",
  Home: "Début",
  End: "Fin",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
};

/** Touches d'un raccourci, à afficher (`Ctrl+Alt+Space` → `Ctrl`, `Alt`, `Espace`). */
export function shortcutKeys(shortcut: string): string[] {
  return shortcut
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => KEY_NAMES[part] ?? part.replace(/^Numpad/, "Pavé "));
}
