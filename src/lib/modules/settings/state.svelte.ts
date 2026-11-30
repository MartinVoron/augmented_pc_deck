import { logError } from "../../logging";
import { getSettings, updateSection, type Config, type Section } from ".";

/**
 * Configuration partagée par toute l'interface. Chaque changement est enregistré
 * tout de suite par le Rust, qui l'applique sans redémarrer l'application.
 */
export const settings = $state<{ config: Config | null; error: string }>({
  config: null,
  error: "",
});

/** Charge la configuration au démarrage de l'interface. */
export async function loadSettings(): Promise<void> {
  try {
    settings.config = await getSettings();
    settings.error = "";
  } catch (e) {
    settings.error = (e as Error).message;
    void logError("paramètres", e);
  }
}

/**
 * Modifie la configuration et enregistre seulement les sections changées, pour ne
 * pas écraser ce que le Rust a changé ailleurs entre-temps (bord de l'encoche…).
 * En cas d'échec, l'ancienne valeur est gardée.
 */
export async function updateSettings(change: (config: Config) => void): Promise<void> {
  if (!settings.config) return;
  const before = $state.snapshot(settings.config) as Config;
  const next = structuredClone(before);
  change(next);
  const keys = [...Object.keys(before), ...Object.keys(next)];
  const sections = keys.filter(
    (key, index) => key !== "version" && keys.indexOf(key) === index,
  ) as Section[];
  try {
    for (const section of sections) {
      if (JSON.stringify(before[section]) === JSON.stringify(next[section])) continue;
      settings.config = await updateSection(section, next[section] ?? null);
    }
    settings.error = "";
  } catch (e) {
    settings.error = (e as Error).message;
    void logError("paramètres", e);
  }
}
