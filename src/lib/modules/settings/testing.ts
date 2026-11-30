// Aide aux tests : imite la commande Rust `settings_update`.
import type { Config } from ".";
import { settings } from "./state.svelte";

/**
 * Réponse du Rust à un appel `settings_update` : la configuration actuelle de
 * l'interface, avec la section reçue remplacée.
 */
export function answerUpdate(args: unknown): Config {
  const { section, value } = args as { section: keyof Config; value: unknown };
  const current = JSON.parse(JSON.stringify(settings.config)) as Config;
  return { ...current, [section]: JSON.parse(JSON.stringify(value ?? null)) };
}
