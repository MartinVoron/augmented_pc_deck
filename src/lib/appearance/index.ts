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
  /** Couleur d'écriture `#rrggbb` de la zone ; absente : celle qui se lit sur le fond. */
  text?: string;
  /** Opacité de la couleur, de 0 (transparente) à 100 (opaque). */
  opacity: number;
}

/** Zones de l'interface personnalisables, dans l'ordre de la sous-page Thème. */
export type Zone = "app" | "notch" | "notchPage";

/** Style d'une tuile : celui du thème, à plat (sans bordure ni ombre) ou en relief. */
export type TileStyle = "theme" | "flat" | "relief";

/** Réglages des tuiles (sous-page Tuiles) : transparence commune, style par zone. */
export interface TilesLook {
  /** Opacité du fond des tuiles, de 0 (transparent) à 100 (opaque). */
  opacity: number;
  /** Style des tuiles de l'application. */
  app: TileStyle;
  /** Style des tuiles de la page de l'encoche (et de l'encoche ancrée). */
  notchPage: TileStyle;
}

/** Réglages d'un bouton d'une zone (sous-page Boutons) : style et couleur du fond. */
export interface ButtonLook {
  /** Style : celui du thème, à plat (sans bordure ni ombre) ou en relief. */
  style: TileStyle;
  /** Couleur `#rrggbb` du fond ; absente : celle du thème. */
  color?: string;
  /** Couleur `#rrggbb` de l'écriture ; absente : celle qui se lit sur le fond. */
  text?: string;
}

/** Boutons de chaque zone : l'application, l'encoche (lecture) et la page de l'encoche. */
export type ButtonsLook = Record<Zone, ButtonLook>;

/**
 * Cadrage d'un média : centre visible en pourcentage (x et y, 50 au centre) et zoom
 * (100 = pas de zoom, `MEDIA_ZOOM_MAX` au plus).
 */
export interface MediaFocus {
  x: number;
  y: number;
  zoom: number;
}

export const MEDIA_ZOOM_MAX = 300;

/** Personnalisations posées par-dessus le thème (sous-pages Thème, Tuiles et Boutons). */
export interface Customization {
  app: Surface;
  notch: Surface;
  notchPage: Surface;
  /** Nom du fichier de l'image ou de la vidéo de fond, dans le dossier `fonds` de la configuration. */
  background?: string;
  /** Opacité du fond (image ou vidéo), de 0 (invisible) à 100 ; absente : 100. */
  backgroundOpacity?: number;
  /** Image ou vidéo du fond de la page de l'encoche (remplace sa couleur) ; même dossier. */
  notchPageBackground?: string;
  /** Image ou vidéo affichée dans l'encoche repliée à la place du logo ; même dossier. */
  notchMedia?: string;
  /** Opacité du fond de la page de l'encoche, de 0 à 100 ; absente : 100. */
  notchPageBackgroundOpacity?: number;
  /** Opacité du média de l'encoche repliée, de 0 à 100 ; absente : 100. */
  notchMediaOpacity?: number;
  /** Partie du média de l'encoche qui est affichée ; absente : cadrage par défaut. */
  notchMediaFocus?: MediaFocus;
  /** Partie du fond de la page de l'encoche qui est affichée ; absente : cadrage par défaut. */
  notchPageFocus?: MediaFocus;
  /** Tuiles ; absentes tant que tout est à sa valeur par défaut. */
  tiles?: TilesLook;
  /** Boutons ; absents tant que tout est à sa valeur par défaut. */
  buttons?: ButtonsLook;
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

/** Couleur de fond d'une tuile du thème, avant la couleur choisie. */
const TILE_BASE: Record<AppliedTheme, string> = {
  glass: "#0c0a18",
  dark: "#14161b",
  light: "#ffffff",
};

/** Couleurs du texte posé sur un fond : principale et atténuée. */
export interface TextColors {
  text: string;
  muted: string;
}

const LIGHT_INK: TextColors = { text: "#f5f5f7", muted: "rgb(245 245 247 / 70%)" };
const DARK_INK: TextColors = { text: "#101218", muted: "rgb(16 18 24 / 70%)" };

function channels(hex: string): number[] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

/** Luminance relative (WCAG) d'une couleur à trois composantes de 0 à 255. */
function luminance([r, g, b]: number[]): number {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/**
 * Texte lisible sur une couleur `#rrggbb` affichée à `opacity` % au-dessus de `backdrop` :
 * clair sur fond sombre, foncé sur fond clair.
 */
export function readableText(color: string, opacity = 100, backdrop = "#000000"): TextColors {
  const alpha = Math.min(100, Math.max(0, opacity)) / 100;
  const shown = channels(color).map((c, i) => c * alpha + channels(backdrop)[i] * (1 - alpha));
  return luminance(shown) > 0.18 ? DARK_INK : LIGHT_INK;
}

/** Couleur de base d'une tuile, pour le sélecteur de couleur. */
export function tileBaseColor(theme: AppliedTheme): string {
  return TILE_BASE[theme];
}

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
  const color = hexOrUndefined(raw.color);
  const text = hexOrUndefined(raw.text);
  return { ...(color ? { color } : {}), ...(text ? { text } : {}), opacity };
}

/** Une couleur `#rrggbb` en minuscules, ou `undefined` si ce n'en est pas une. */
function hexOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && HEX_COLOR.test(value) ? value.toLowerCase() : undefined;
}

/** Réglages des tuiles tels qu'enregistrés ; `undefined` s'ils sont tous par défaut. */
export function sanitizeTilesLook(value: unknown): TilesLook | undefined {
  if (!isRecord(value)) return undefined;
  const opacity =
    typeof value.opacity === "number" && Number.isFinite(value.opacity)
      ? Math.round(Math.min(100, Math.max(0, value.opacity)))
      : 100;
  const style = (raw: unknown): TileStyle => (raw === "flat" || raw === "relief" ? raw : "theme");
  const look: TilesLook = { opacity, app: style(value.app), notchPage: style(value.notchPage) };
  return opacity === 100 && look.app === "theme" && look.notchPage === "theme" ? undefined : look;
}

/** Réglages d'un bouton tels qu'enregistrés : style inconnu ramené au thème, couleur valide. */
export function sanitizeButtonLook(value: unknown): ButtonLook {
  const raw = isRecord(value) ? value : {};
  const style: TileStyle = raw.style === "flat" || raw.style === "relief" ? raw.style : "theme";
  const color = hexOrUndefined(raw.color);
  const text = hexOrUndefined(raw.text);
  return { style, ...(color ? { color } : {}), ...(text ? { text } : {}) };
}

const BUTTON_ZONES: Zone[] = ["app", "notch", "notchPage"];

/** Boutons tels qu'enregistrés ; `undefined` s'ils sont tous par défaut. */
export function sanitizeButtons(value: unknown): ButtonsLook | undefined {
  if (!isRecord(value)) return undefined;
  const buttons = Object.fromEntries(
    BUTTON_ZONES.map((zone) => [zone, sanitizeButtonLook(value[zone])]),
  ) as ButtonsLook;
  const customized = BUTTON_ZONES.some((zone) => !isButtonDefault(buttons[zone]));
  return customized ? buttons : undefined;
}

function isButtonDefault(look: ButtonLook): boolean {
  return look.style === "theme" && look.color === undefined && look.text === undefined;
}

/** Variables de keys.css posées pour un bouton personnalisé. */
const KEY_VARS = [
  "--key-bg",
  "--key-bg-hover",
  "--key-fg",
  "--key-selected-fg",
  "--key-border",
  "--key-shadow",
  "--key-shadow-pressed",
] as const;

const RELIEF_SHADOW =
  "0 3px 0 rgb(0 0 0 / 55%), 0 8px 14px rgb(0 0 0 / 35%), inset 0 1px 0 rgb(255 255 255 / 22%), inset 0 -2px 0 rgb(0 0 0 / 25%)";

/**
 * Variables `--key-*` d'un bouton personnalisé (style et couleur) ; `undefined` laisse le thème.
 */
export function buttonVars(look: ButtonLook | undefined): Record<string, string> | undefined {
  if (!look || isButtonDefault(look)) return undefined;
  const vars: Record<string, string> = {};
  if (look.color) {
    vars["--key-bg"] = look.color;
    vars["--key-bg-hover"] = `color-mix(in srgb, ${look.color} 85%, white)`;
    const ink = readableText(look.color);
    vars["--key-fg"] = ink.text;
    // Sur un fond clair, le bouton sélectionné passe en foncé (l'accent y serait illisible).
    if (ink.text === DARK_INK.text) vars["--key-selected-fg"] = ink.text;
  }
  if (look.text) vars["--key-fg"] = look.text;
  if (look.style === "flat") {
    vars["--key-border"] = "transparent";
    vars["--key-shadow"] = "none";
    vars["--key-shadow-pressed"] = "inset 0 2px 4px rgb(0 0 0 / 25%)";
  } else if (look.style === "relief") {
    vars["--key-shadow"] = RELIEF_SHADOW;
    vars["--key-shadow-pressed"] = "0 0 0 rgb(0 0 0 / 55%), inset 0 2px 4px rgb(0 0 0 / 40%)";
  }
  return vars;
}

/** Attribut `style` d'un élément qui porte des boutons personnalisés ; vide par défaut. */
export function buttonStyle(look: ButtonLook | undefined): string {
  return Object.entries(buttonVars(look) ?? {})
    .map(([name, value]) => `${name}: ${value}`)
    .join("; ");
}

/**
 * Fond d'une tuile, si elle est personnalisée (couleur propre ou transparence) ;
 * `undefined` laisse le fond du thème.
 */
export function tileFill(
  tile: { color?: string },
  look: TilesLook | undefined,
  theme: AppliedTheme,
): string | undefined {
  const opacity = look?.opacity ?? 100;
  if (tile.color === undefined && opacity >= 100) return undefined;
  return surfaceFill({ color: tile.color, opacity }, TILE_BASE[theme]);
}

/**
 * Couleurs du texte d'une tuile au fond personnalisé (couleur propre ou transparence) ;
 * `undefined` laisse le texte du thème.
 */
export function tileText(
  tile: { color?: string },
  look: TilesLook | undefined,
  theme: AppliedTheme,
): TextColors | undefined {
  const opacity = look?.opacity ?? 100;
  if (tile.color === undefined && opacity >= 100) return undefined;
  return readableText(tile.color ?? TILE_BASE[theme], opacity, THEME_BASE[theme]);
}

/** Une zone est personnalisée si elle a une couleur, une écriture ou n'est pas tout à fait opaque. */
function isSurfaceCustomized(surface: Surface): boolean {
  return surface.color !== undefined || surface.text !== undefined || surface.opacity !== 100;
}

/** Couleur d'écriture d'une zone : la sienne, sinon celle qui se lit sur son fond. */
export function zoneInk(surface: Surface, zone: Zone, theme: AppliedTheme): string {
  return (
    surface.text ??
    readableText(surface.color ?? zoneBase(zone, theme), surface.opacity, THEME_BASE[theme]).text
  );
}

/**
 * Variables de texte (`--color-text` et sa version atténuée) d'une zone qui a sa propre
 * écriture ; `undefined` laisse le texte du thème. Posées sur l'élément qui contient la zone.
 */
export function inkVars(text: string | undefined): { text: string; muted: string } | undefined {
  if (!text) return undefined;
  const [r, g, b] = channels(text);
  return { text, muted: `rgb(${r} ${g} ${b} / 0.7)` };
}

/** Personnalisations sans valeur par défaut, ou `undefined` si tout est par défaut. */
function sanitizeCustom(value: unknown): Customization | undefined {
  if (!isRecord(value)) return undefined;
  const custom: Customization = {
    app: sanitizeSurface(value.app),
    notch: sanitizeSurface(value.notch),
    notchPage: sanitizeSurface(value.notchPage),
  };
  if (typeof value.notchPageBackground === "string" && value.notchPageBackground) {
    custom.notchPageBackground = value.notchPageBackground;
  }
  if (typeof value.notchMedia === "string" && value.notchMedia) {
    custom.notchMedia = value.notchMedia;
    const opacity = clampPercent(value.notchMediaOpacity);
    if (opacity !== 100) custom.notchMediaOpacity = opacity;
    const focus = sanitizeMediaFocus(value.notchMediaFocus);
    if (focus) custom.notchMediaFocus = focus;
  }
  if (typeof value.notchPageBackground === "string" && value.notchPageBackground) {
    const opacity = clampPercent(value.notchPageBackgroundOpacity);
    if (opacity !== 100) custom.notchPageBackgroundOpacity = opacity;
    const focus = sanitizeMediaFocus(value.notchPageFocus);
    if (focus) custom.notchPageFocus = focus;
  }
  if (typeof value.background === "string" && value.background) {
    custom.background = value.background;
    const opacity = clampPercent(value.backgroundOpacity);
    if (opacity !== 100) custom.backgroundOpacity = opacity;
  }
  const tiles = sanitizeTilesLook(value.tiles);
  if (tiles) custom.tiles = tiles;
  const buttons = sanitizeButtons(value.buttons);
  if (buttons) custom.buttons = buttons;
  const customized =
    custom.background !== undefined ||
    custom.notchPageBackground !== undefined ||
    custom.notchMedia !== undefined ||
    custom.tiles !== undefined ||
    custom.buttons !== undefined ||
    (["app", "notch", "notchPage"] as const).some((zone) => isSurfaceCustomized(custom[zone]));
  return customized ? custom : undefined;
}

/** Cadrage d'un média tel qu'enregistré ; `undefined` s'il est celui par défaut. */
export function sanitizeMediaFocus(value: unknown): MediaFocus | undefined {
  const raw = isRecord(value) ? value : {};
  const focus: MediaFocus = {
    x: clampNumber(raw.x, 0, 100, 50),
    y: clampNumber(raw.y, 0, 100, 50),
    zoom: clampNumber(raw.zoom, 100, MEDIA_ZOOM_MAX, 100),
  };
  return focus.x === 50 && focus.y === 50 && focus.zoom === 100 ? undefined : focus;
}

/** Nombre arrondi entre `min` et `max` ; `fallback` s'il n'est pas un nombre. */
function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.min(max, Math.max(min, value)))
    : fallback;
}

/** Pourcentage entre 0 et 100, arrondi ; 100 s'il est absent ou invalide. */
function clampPercent(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.min(100, Math.max(0, value)))
    : 100;
}

/** Vrai pour une vidéo de fond (MP4 ou WebM), faux pour une image. */
export function isVideoName(name: string): boolean {
  return /\.(mp4|webm)$/i.test(name);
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

/** Réglages des tuiles à leur valeur par défaut. */
export const DEFAULT_TILES: TilesLook = { opacity: 100, app: "theme", notchPage: "theme" };

/** Boutons à leur valeur par défaut. */
export const DEFAULT_BUTTONS: ButtonsLook = {
  app: { style: "theme" },
  notch: { style: "theme" },
  notchPage: { style: "theme" },
};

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
    const veil = imageVeil(custom, theme, backdrop !== undefined);
    root.style.setProperty("--app-bg", `${veil}${image}${fill}`);
    const ink =
      inkVars(app.text) ??
      readableText(app.color ?? zoneBase("app", theme), app.opacity, THEME_BASE[theme]);
    root.style.setProperty("--color-text", ink.text);
    root.style.setProperty("--color-text-muted", ink.muted);
  } else {
    root.style.removeProperty("--app-bg");
    root.style.removeProperty("--color-text");
    root.style.removeProperty("--color-text-muted");
  }
  setZoneFill(root, "--notch-fill", custom?.notch ?? DEFAULT_CUSTOMIZATION.notch, "notch", theme);
  setZoneFill(
    root,
    "--notch-page-fill",
    custom?.notchPage ?? DEFAULT_CUSTOMIZATION.notchPage,
    "notchPage",
    theme,
  );
  // Boutons de l'application seulement : l'encoche pose les siens (voir `buttonStyle`).
  const vars = look.app !== false ? buttonVars(custom?.buttons?.app) : undefined;
  for (const name of KEY_VARS) {
    if (vars?.[name]) root.style.setProperty(name, vars[name]);
    else root.style.removeProperty(name);
  }
}

/**
 * Voile posé sur l'image de fond quand elle est transparente : la couleur de la zone, à
 * l'opacité inverse de celle de l'image. Vide quand l'image est opaque ou absente.
 */
function imageVeil(custom: Customization | undefined, theme: AppliedTheme, image: boolean): string {
  const alpha = custom?.backgroundOpacity ?? 100;
  if (!image || alpha >= 100) return "";
  const [r, g, b] = channels(custom?.app.color ?? zoneBase("app", theme));
  const veil = `rgb(${r} ${g} ${b} / ${(100 - alpha) / 100})`;
  return `linear-gradient(${veil}, ${veil}), `;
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
