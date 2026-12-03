// Applique l'apparence choisie dans les paramètres à la page.
import { call } from "../tauri";
import { logError } from "../logging";
import { settings } from "../modules/settings/state.svelte";
import { appliedAppearance, applyToDocument } from ".";

/** Réglage clair ou sombre de Windows, suivi en direct. */
export const system = $state({ dark: true });

/** Image de fond affichée : nom du fichier copié et son contenu en `data:` URL. */
export const backdrop = $state<{ url?: string }>({});

/** Nom de l'image dont la lecture a été demandée (variable simple, hors réactivité). */
let requested: string | undefined;

/** Lit l'image de fond enregistrée, une seule fois par nom de fichier. */
export async function loadBackdrop(name: string | undefined): Promise<void> {
  if (name === requested) return;
  requested = name;
  backdrop.url = undefined;
  if (!name) return;
  try {
    const url = await call("appearance_background_read", { name });
    if (requested === name) backdrop.url = url;
  } catch (e) {
    void logError("apparence", e);
  }
}

/**
 * Niveau de flou en cours de réglage (curseur pas encore lâché) : affiché tout de suite,
 * enregistré seulement au lâcher du curseur.
 */
export const blurPreview = $state<{ value: number | null }>({ value: null });

/** Suit le réglage clair ou sombre du système. Renvoie la fonction qui arrête le suivi. */
export function watchSystemScheme(): () => void {
  const query = globalThis.matchMedia?.("(prefers-color-scheme: dark)");
  if (!query) return () => {};
  system.dark = query.matches;
  const onchange = (event: MediaQueryListEvent) => (system.dark = event.matches);
  query.addEventListener("change", onchange);
  return () => query.removeEventListener("change", onchange);
}

/**
 * Applique l'apparence de la configuration. À appeler dans un `$effect` :
 * il se relance quand la configuration, le mode de Windows, l'ancrage ou le curseur changent.
 */
export function syncAppearance(docked: boolean): void {
  const appearance = settings.config?.appearance;
  const value =
    blurPreview.value === null ? appearance : { ...appearance, blur: blurPreview.value };
  void loadBackdrop(appearance?.custom?.background);
  applyToDocument(document.documentElement, appliedAppearance(value, system.dark, docked), {
    custom: value?.custom,
    backdrop: backdrop.url,
    app: !docked,
  });
}
