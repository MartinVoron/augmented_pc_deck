// Ouverture de l'écran des paramètres, depuis le rail ou depuis une tuile
// (« Se connecter » sur une tuile GitHub ou Gmail déconnectée).

/** Écran des paramètres : ouvert ou non, et section affichée à l'ouverture. */
export const settingsScreen = $state({ open: false, section: "general" });

/** Ouvre les paramètres sur une section (« general », « github », « gmail »…). */
export function openSettings(section = "general"): void {
  settingsScreen.section = section;
  settingsScreen.open = true;
}

/** Ferme les paramètres. */
export function closeSettings(): void {
  settingsScreen.open = false;
}
