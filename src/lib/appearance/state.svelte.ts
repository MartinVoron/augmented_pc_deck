// Applique l'apparence choisie dans les paramètres à la page.
import { convertFileSrc } from "@tauri-apps/api/core";
import { SvelteSet } from "svelte/reactivity";
import { call } from "../tauri";
import { logError } from "../logging";
import { settings } from "../modules/settings/state.svelte";
import { appliedAppearance, applyToDocument, isVideoName } from ".";

/** Réglage clair ou sombre de Windows, suivi en direct. */
export const system = $state({ dark: true });

/**
 * Fond affiché : une image en `data:` URL (`url`), ou une vidéo désignée par son adresse
 * `asset:` (`video`), lue directement depuis le fichier copié.
 */
export const backdrop = $state<{ url?: string; video?: string }>({});

/** Nom de l'image dont la lecture a été demandée (variable simple, hors réactivité). */
let requested: string | undefined;

/** Lit le fond enregistré, une seule fois par nom de fichier. */
export async function loadBackdrop(name: string | undefined): Promise<void> {
  if (name === requested) return;
  requested = name;
  backdrop.url = undefined;
  backdrop.video = undefined;
  if (!name) return;
  try {
    if (isVideoName(name)) {
      // Une vidéo n'est pas copiée en mémoire : elle est lue depuis le fichier (protocole asset).
      const path = await call("appearance_background_path", { name });
      if (requested === name) backdrop.video = convertFileSrc(path);
    } else {
      const url = await call("appearance_background_read", { name });
      if (requested === name) backdrop.url = url;
    }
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

/** Un média chargé : image en `data:` URL, ou vidéo désignée par son adresse `asset:`. */
export interface MediaSource {
  url?: string;
  video?: string;
}

/** Médias déjà lus, par nom de fichier (les noms sont uniques : pas besoin de les relire). */
export const media = $state<Record<string, MediaSource>>({});

/** Noms en cours de lecture, pour ne pas les demander deux fois. */
const reading = new SvelteSet<string>();

/** Lit un média du dossier des fonds, une seule fois. Une erreur est journalisée, sans effet. */
export async function loadMedia(name: string): Promise<void> {
  if (!name || media[name] || reading.has(name)) return;
  reading.add(name);
  try {
    if (isVideoName(name)) {
      const path = await call("appearance_background_path", { name });
      media[name] = { video: convertFileSrc(path) };
    } else {
      media[name] = { url: await call("appearance_background_read", { name }) };
    }
  } catch (e) {
    void logError("apparence", e);
  } finally {
    reading.delete(name);
  }
}
