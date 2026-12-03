// Apparence de l'interface : thème et niveau de flou
// (enregistrés dans la configuration, voir src-tauri/src/modules/settings/config.rs).

/** Thème choisi dans les paramètres ; `system` suit le réglage clair ou sombre de Windows. */
export type Theme = "glass" | "dark" | "light" | "system";

/** Thème effectivement affiché. */
export type AppliedTheme = Exclude<Theme, "system">;

/** Palette effectivement affichée. */
export type ColorScheme = "dark" | "light";

/** Couleur et opacité d'une zone : application, encoche ou page de l'encoche. */
export interface Surface {
  /** Couleur `#rrggbb` ; absente : celle du thème (ou du noir pour l'encoche). */
  color?: string;
  /** Opacité de la couleur, de 0 (transparente) à 100 (opaque). */
  opacity: number;
}

/** Zones de l'interface personnalisables, dans l'ordre de la sous-page Thème. */
export type Zone = "app" | "notch" | "notchPage";

/** Personnalisations posées par-dessus le thème (sous-page Thème). */
export interface Customization {
  app: Surface;
  notch: Surface;
  notchPage: Surface;
  /** Nom du fichier de l'image de fond, dans le dossier `fonds` de la configuration. */
  background?: string;
}

export interface AppearanceSettings {
  theme: Theme;
  /** Flou des tuiles du thème Verre macOS, en pourcentage : 0 transparent, 100 flou complet. */
  blur: number;
  /** Personnalisations ; absentes tant que tout est à sa valeur par défaut. */
  custom?: Customization;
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
type StoredAppearance = { theme?: unknown; mode?: unknown; blur?: unknown; custom?: unknown };

/** Couleur de fond de chaque thème, comme `--color-bg` dans theme.css (sans le dégradé). */
const THEME_BASE: Record<AppliedTheme, string> = {
  glass: "#0b0a14",
  dark: "#0a0b0e",
  light: "#eef0f4",
};

/** Couleur de base d'une zone, avant la couleur choisie. */
export function zoneBase(zone: Zone, theme: AppliedTheme): string {
  return zone === "app" ? THEME_BASE[theme] : "#000000";
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Une zone telle qu'enregistrée : couleur valide (sinon absente), opacité entre 0 et 100. */
export function sanitizeSurface(value: unknown): Surface {
  const raw = isRecord(value) ? value : {};
  const opacity =
    typeof raw.opacity === "number" && Number.isFinite(raw.opacity)
      ? Math.round(Math.min(100, Math.max(0, raw.opacity)))
      : 100;
  const color = typeof raw.color === "string" && HEX_COLOR.test(raw.color) ? raw.color : undefined;
  return color ? { color: color.toLowerCase(), opacity } : { opacity };
}

/** Une zone est personnalisée si elle a une couleur ou n'est pas tout à fait opaque. */
function isSurfaceCustomized(surface: Surface): boolean {
  return surface.color !== undefined || surface.opacity !== 100;
}

/** Personnalisations sans valeur par défaut, ou `undefined` si tout est par défaut. */
function sanitizeCustom(value: unknown): Customization | undefined {
  if (!isRecord(value)) return undefined;
  const custom: Customization = {
    app: sanitizeSurface(value.app),
    notch: sanitizeSurface(value.notch),
    notchPage: sanitizeSurface(value.notchPage),
  };
  if (typeof value.background === "string" && value.background) {
    custom.background = value.background;
  }
  const customized =
    custom.background !== undefined ||
    (["app", "notch", "notchPage"] as const).some((zone) => isSurfaceCustomized(custom[zone]));
  return customized ? custom : undefined;
}

/**
 * Modifie les personnalisations d'une apparence : renvoie une nouvelle apparence,
 * sans clé `custom` si tout revient par défaut (ce qui garde la configuration propre).
 */
export function customize(
  value: StoredAppearance | null | undefined,
  edit: (custom: Customization) => void,
): AppearanceSettings {
  const appearance = sanitizeAppearance(value);
  const custom: Customization = structuredClone(appearance.custom ?? DEFAULT_CUSTOMIZATION);
  edit(custom);
  const sanitized = sanitizeCustom(custom);
  const plain: AppearanceSettings = { theme: appearance.theme, blur: appearance.blur };
  return sanitized ? { ...plain, custom: sanitized } : plain;
}

/** Personnalisations à leur valeur par défaut. */
export const DEFAULT_CUSTOMIZATION: Customization = {
  app: { opacity: 100 },
  notch: { opacity: 100 },
  notchPage: { opacity: 100 },
};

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
  const appearance: AppearanceSettings = {
    theme: storedTheme(value),
    blur: clampBlur(value?.blur),
  };
  const custom = sanitizeCustom(value?.custom);
  return custom ? { ...appearance, custom } : appearance;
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

/** Couleur CSS d'une zone : sa couleur (ou celle de base), avec l'opacité choisie. */
export function surfaceFill(surface: Surface, base: string): string {
  const hex = surface.color ?? base;
  if (surface.opacity >= 100) return hex;
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(" ")} / ${surface.opacity / 100})`;
}

/** Ce qui personnalise l'affichage en plus du thème. */
export interface Look {
  custom?: Customization;
  /** Image de fond, en `data:` URL. */
  backdrop?: string;
  /** Fond de la fenêtre et de ses pages ; faux pour l'encoche ancrée. */
  app?: boolean;
}

/** Pose les attributs lus par theme.css sur la racine du document. */
export function applyToDocument(
  root: HTMLElement,
  applied: AppliedAppearance,
  look: Look = {},
): void {
  root.dataset.theme = applied.theme;
  root.dataset.scheme = applied.scheme;
  // De 0 à 1 : theme.css en déduit le flou et l'opacité des tuiles du thème Verre macOS.
  root.style.setProperty("--glass-level", String(applied.blur / 100));
  applyLook(root, applied.theme, look);
}

/** Variables de personnalisation : retirées quand elles sont par défaut, pour le thème seul. */
function applyLook(root: HTMLElement, theme: AppliedTheme, look: Look): void {
  const { custom, backdrop } = look;
  const app = custom?.app ?? DEFAULT_CUSTOMIZATION.app;
  const appCustomized = isSurfaceCustomized(app) || backdrop !== undefined;
  if (look.app !== false && appCustomized) {
    const fill = surfaceFill(app, zoneBase("app", theme));
    const image = backdrop ? `url("${backdrop}") center / cover no-repeat, ` : "";
    root.style.setProperty("--app-bg", `${image}${fill}`);
  } else {
    root.style.removeProperty("--app-bg");
  }
  setZoneFill(root, "--notch-fill", custom?.notch ?? DEFAULT_CUSTOMIZATION.notch, "notch", theme);
  setZoneFill(
    root,
    "--notch-page-fill",
    custom?.notchPage ?? DEFAULT_CUSTOMIZATION.notchPage,
    "notchPage",
    theme,
  );
}

function setZoneFill(
  root: HTMLElement,
  variable: string,
  surface: Surface,
  zone: Zone,
  theme: AppliedTheme,
): void {
  if (isSurfaceCustomized(surface)) {
    root.style.setProperty(variable, surfaceFill(surface, zoneBase(zone, theme)));
  } else {
    root.style.removeProperty(variable);
  }
}
