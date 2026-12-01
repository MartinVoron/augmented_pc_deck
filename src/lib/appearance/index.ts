// Apparence de l'interface : thème et niveau de flou
// (enregistrés dans la configuration, voir src-tauri/src/modules/settings/config.rs).

/** Thème choisi dans les paramètres ; `system` suit le réglage clair ou sombre de Windows. */
export type Theme = "glass" | "dark" | "light" | "system";

/** Thème effectivement affiché. */
export type AppliedTheme = Exclude<Theme, "system">;

/** Palette effectivement affichée. */
export type ColorScheme = "dark" | "light";

export interface AppearanceSettings {
  theme: Theme;
  /** Flou des tuiles du thème Verre macOS, en pourcentage : 0 transparent, 100 flou complet. */
  blur: number;
}

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: "dark",
  blur: 100,
};

/** Ramène un niveau de flou entre 0 et 100 (100 s'il est absent ou invalide). */
export function clampBlur(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_APPEARANCE.blur;
  return Math.round(Math.min(100, Math.max(0, value)));
}

/** Nom de chaque thème, pour les paramètres, dans l'ordre affiché. */
export const THEME_LABELS: Record<Theme, string> = {
  glass: "Verre macOS",
  dark: "Sombre",
  light: "Clair",
  system: "Comme Windows",
};

/** Apparence telle qu'enregistrée, y compris par une ancienne version de l'application. */
type StoredAppearance = { theme?: unknown; mode?: unknown; blur?: unknown };

/**
 * Thème d'une configuration, anciens thèmes compris : Classique devient Sombre,
 * Verre clair devient Clair, Verre sombre ou « Comme Windows » devient Verre macOS.
 */
function storedTheme(value: StoredAppearance | null | undefined): Theme {
  const theme = value?.theme;
  if (theme === "classic") return "dark";
  if (theme === "glass" && value?.mode === "light") return "light";
  if (typeof theme === "string" && theme in THEME_LABELS) return theme as Theme;
  return DEFAULT_APPEARANCE.theme;
}

/** Complète une apparence absente, incomplète ou ancienne. */
export function sanitizeAppearance(value?: StoredAppearance | null): AppearanceSettings {
  return { theme: storedTheme(value), blur: clampBlur(value?.blur) };
}

/** Thème à afficher : « Comme Windows » devient Sombre ou Clair. */
export function resolveTheme(appearance: AppearanceSettings, systemDark: boolean): AppliedTheme {
  if (appearance.theme === "system") return systemDark ? "dark" : "light";
  return appearance.theme;
}

/** Ce qu'il faut appliquer à la page et à la fenêtre. */
export interface AppliedAppearance {
  theme: AppliedTheme;
  scheme: ColorScheme;
  /** Niveau de flou des tuiles, de 0 à 100. */
  blur: number;
}

/**
 * Apparence à appliquer. Ancrée en encoche, la fenêtre garde le thème Sombre :
 * l'encoche a son propre dessin, transparent autour.
 */
export function appliedAppearance(
  value: StoredAppearance | null | undefined,
  systemDark: boolean,
  docked: boolean,
): AppliedAppearance {
  const appearance = sanitizeAppearance(value);
  if (docked) return { theme: "dark", scheme: "dark", blur: DEFAULT_APPEARANCE.blur };
  const theme = resolveTheme(appearance, systemDark);
  return { theme, scheme: theme === "light" ? "light" : "dark", blur: appearance.blur };
}

/** Pose les attributs lus par theme.css sur la racine du document. */
export function applyToDocument(root: HTMLElement, applied: AppliedAppearance): void {
  root.dataset.theme = applied.theme;
  root.dataset.scheme = applied.scheme;
  // De 0 à 1 : theme.css en déduit le flou et l'opacité des tuiles du thème Verre macOS.
  root.style.setProperty("--glass-level", String(applied.blur / 100));
}
