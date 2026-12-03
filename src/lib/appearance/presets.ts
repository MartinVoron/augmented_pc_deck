// Préréglages d'apparence : un nom posé sur un ensemble de réglages (thème, tuiles, boutons,
// image de fond), enregistré dans la configuration (section `appearancePresets`) ou dans un fichier.
import { customize, sanitizeAppearance, type AppearanceSettings } from ".";

export interface AppearancePreset {
  id: string;
  name: string;
  /** Réglages ; l'image de fond, si elle existe, est une copie propre au préréglage. */
  appearance: AppearanceSettings;
}

/** Longueur maximale d'un nom de préréglage. */
export const PRESET_NAME_MAX = 40;

/** Marque d'un fichier de préréglage exporté, pour refuser les autres fichiers JSON. */
export const PRESET_FORMAT = "augmented-pc-deck/apparence";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Nom nettoyé : sans espaces autour, tronqué ; vide s'il ne reste rien. */
export function cleanName(value: string): string {
  return value.trim().slice(0, PRESET_NAME_MAX).trim();
}

/** Identifiant court, unique pour la configuration. */
export function newPresetId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Les préréglages tels qu'enregistrés : sans nom ou sans identifiant unique, ils sont ignorés. */
export function sanitizePresets(value: unknown): AppearancePreset[] {
  if (!Array.isArray(value)) return [];
  const presets: AppearancePreset[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) continue;
    const name = typeof raw.name === "string" ? cleanName(raw.name) : "";
    const id = typeof raw.id === "string" && raw.id ? raw.id : "";
    if (!name || !id || presets.some((preset) => preset.id === id)) continue;
    presets.push({ id, name, appearance: sanitizeAppearance(raw.appearance as never) });
  }
  return presets;
}

/** Vrai si un autre préréglage porte déjà ce nom (sans tenir compte de la casse). */
export function nameTaken(presets: AppearancePreset[], name: string, exceptId?: string): boolean {
  const wanted = name.toLocaleLowerCase("fr");
  return presets.some(
    (preset) => preset.id !== exceptId && preset.name.toLocaleLowerCase("fr") === wanted,
  );
}

/** Nom libre : « Nom », puis « Nom (2) », « Nom (3) »… */
export function uniqueName(presets: AppearancePreset[], name: string): string {
  let candidate = cleanName(name) || "Préréglage";
  for (let number = 2; nameTaken(presets, candidate); number++) {
    const suffix = ` (${number})`;
    candidate = `${cleanName(name).slice(0, PRESET_NAME_MAX - suffix.length)}${suffix}`;
  }
  return candidate;
}

/** Champs de personnalisation qui portent un fichier copié (image ou vidéo). */
export const MEDIA_FIELDS = ["background", "notchPageBackground", "notchMedia"] as const;
export type MediaField = (typeof MEDIA_FIELDS)[number];
/** Noms de fichiers copiés (ou contenus en `data:` URL dans un fichier), par champ. */
export type MediaCopies = Partial<Record<MediaField, string>>;

/** Fichiers copiés des réglages, par champ. */
export function mediaNames(appearance: AppearanceSettings): MediaCopies {
  const names: MediaCopies = {};
  for (const field of MEDIA_FIELDS) {
    const name = appearance.custom?.[field];
    if (name) names[field] = name;
  }
  return names;
}

/** Réglages sans fichier copié : leurs noms n'ont de sens que dans cette installation. */
export function withoutMedia(appearance: AppearanceSettings): AppearanceSettings {
  return customize(appearance, (custom) => {
    for (const field of MEDIA_FIELDS) delete custom[field];
  });
}

/** Réglages avec les fichiers copiés donnés (un champ absent est retiré). */
export function withMedia(appearance: AppearanceSettings, copies: MediaCopies): AppearanceSettings {
  return customize(appearance, (custom) => {
    for (const field of MEDIA_FIELDS) {
      if (copies[field]) custom[field] = copies[field];
      else delete custom[field];
    }
  });
}

/** Réglages sans image de fond : le nom du fichier n'a de sens que dans cette installation. */
export function withoutBackground(appearance: AppearanceSettings): AppearanceSettings {
  return customize(appearance, (custom) => delete custom.background);
}

/** Réglages avec l'image de fond donnée (ou sans image si elle est absente). */
export function withBackground(
  appearance: AppearanceSettings,
  background: string | undefined,
): AppearanceSettings {
  return customize(appearance, (custom) => {
    if (background) custom.background = background;
    else delete custom.background;
  });
}

/**
 * Contenu d'un fichier de préréglage. `media` contient chaque fichier en `data:` URL (image ou
 * vidéo), par champ.
 */
export function presetFile(
  name: string,
  appearance: AppearanceSettings,
  media: MediaCopies = {},
): string {
  return JSON.stringify(
    {
      format: PRESET_FORMAT,
      version: 2,
      name,
      appearance: withoutMedia(appearance),
      ...(Object.keys(media).length > 0 ? { media } : {}),
    },
    null,
    2,
  );
}

/** Une `data:` URL d'image ou de vidéo, telle qu'attendue dans un fichier de préréglage. */
function isMediaDataUrl(value: unknown): value is string {
  return typeof value === "string" && /^data:(image|video)\//.test(value);
}

/**
 * Lit un fichier de préréglage. Lève une erreur en français si le fichier n'en est pas un.
 * Les fichiers de la version 1 (fond seul, champ `background`) restent lisibles.
 */
export function parsePresetFile(text: string): {
  name: string;
  appearance: AppearanceSettings;
  media: MediaCopies;
} {
  const invalid = new Error("Ce fichier n'est pas un préréglage d'apparence.");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw invalid;
  }
  if (!isRecord(data) || data.format !== PRESET_FORMAT || !isRecord(data.appearance)) throw invalid;
  const name = typeof data.name === "string" ? cleanName(data.name) : "";
  const media: MediaCopies = {};
  const listed = isRecord(data.media) ? data.media : {};
  for (const field of MEDIA_FIELDS) {
    const value = field === "background" && !listed.background ? data.background : listed[field];
    if (isMediaDataUrl(value)) media[field] = value;
  }
  return {
    name: name || "Préréglage importé",
    appearance: withoutMedia(sanitizeAppearance(data.appearance as never)),
    media,
  };
}

/** Identifiant de préréglage pour un nouveau préréglage. */
export function makePreset(name: string, appearance: AppearanceSettings): AppearancePreset {
  return { id: newPresetId(), name, appearance };
}
