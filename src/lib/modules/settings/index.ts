// Paramètres : lecture et enregistrement de la configuration (voir src-tauri/src/modules/settings).
import type { AppearanceSettings } from "../../appearance";
import type { AppearancePreset } from "../../appearance/presets";
import type { DockEdge, NotchStyle } from "../../dock";
import { DEFAULT_PAGES, defaultNotchPage } from "../../grid/defaultLayout";
import type { GridShape, SizePreset } from "../../grid/sizes";
import type { TileSize } from "../../grid/types";
import { call } from "../../tauri";
import type { GraphMetric } from "../graphs";
import type { Habit } from "../habits";
import type { Shortcut } from "../launcher";
import type { TimerSettings } from "../timers";
import type { PomodoroSettings } from "../timers/pomodoro";
import type { Todo } from "../todos";
import type { Script } from "../scripts";
import type { TrackedProject, Tracking } from "../suivi";
import type { Place } from "../weather";

/** Une tuile de la grille, telle qu'enregistrée dans la configuration. */
export interface TileSettings {
  id: string;
  kind: string;
  title: string;
  /** Couleur de fond propre à la tuile (`#rrggbb`) ; absente : celle du thème. */
  color?: string;
  /** Largeur × hauteur en cases (`"2x1"`), voir `src/lib/grid/types.ts`. */
  size: TileSize;
  /** Raccourcis d'une tuile du lanceur. */
  shortcuts?: Shortcut[];
  /** Scripts d'une tuile des scripts. */
  scripts?: Script[];
  /** Comptes à rebours d'une tuile des minuteurs. */
  timers?: TimerSettings[];
  /** Durées du mode Pomodoro d'une tuile des minuteurs. */
  pomodoro?: PomodoroSettings;
  /** Tâches d'une tuile de la liste de tâches. */
  todos?: Todo[];
  /** Habitudes d'une tuile Habitudes. */
  habits?: Habit[];
  /** Texte d'une tuile Bloc-notes. */
  note?: string;
  /** Masque les tâches terminées. */
  hideDone?: boolean;
  /** Projets d'une tuile Temps par projet. */
  projects?: TrackedProject[];
  /** Projet suivi en ce moment, d'une tuile Temps par projet. */
  tracking?: Tracking | null;
  /** Mesures affichées d'une tuile Graphiques (toutes si absent). */
  metrics?: GraphMetric[];
  /** Affiche les secondes d'une tuile Horloge. */
  showSeconds?: boolean;
  /** Ville d'une tuile Météo (Caen si absente). */
  location?: Place;
  /** Adresses des flux d'une tuile Flux RSS. */
  feeds?: string[];
  /** Adresse https, chemin pointé et libellé d'une tuile API personnalisée. */
  apiUrl?: string;
  apiPath?: string;
  apiLabel?: string;
  /** Symboles d'une tuile Cours (BTC, ETH, AAPL, MSFT si absent). */
  symbols?: string[];
}

/** Une page de tuiles (un onglet). */
export interface PageSettings {
  id: string;
  name: string;
  /** Écran d'accueil : affiché à l'ouverture, il ne peut pas être supprimé. */
  home?: boolean;
  /** Page de l'encoche : seule affichée au survol, elle ne peut pas être supprimée. */
  notch?: boolean;
  /** Couleur de l'icône de la page dans le rail ; sans elle, celle du thème. */
  color?: string;
  tiles: TileSettings[];
}

/** Un profil de disposition enregistré : un jeu de pages, hors du profil actif. */
export interface ProfileSettings {
  id: string;
  name: string;
  pages: PageSettings[];
}

/** Disposition : les pages du profil actif, puis les autres profils (voir `src/lib/grid/profiles.ts`). */
export interface LayoutSettings {
  /** Pages de tuiles du profil actif, dans l'ordre des onglets. */
  pages: PageSettings[];
  /** Profil actif (« Principal » si absent). */
  profile?: { id: string; name: string };
  /** Les autres profils de disposition (aucun si absent). */
  profiles?: ProfileSettings[];
}

/** Configuration complète de l'application (fichier `config.json`). */
export interface Config {
  version: number;
  general: {
    /** Langue de l'interface (`fr` uniquement pour l'instant). */
    language: string;
    notificationsEnabled: boolean;
    /** Mode focus : aucune notification, et seules les tâches à faire restent visibles. */
    focusMode?: boolean;
  };
  window: {
    /** Fenêtre toujours au-dessus des autres. */
    alwaysOnTop: boolean;
    fullscreen: boolean;
    /** Bord où la fenêtre est ancrée en encoche (absent d'une ancienne configuration). */
    dock?: DockEdge;
    /** Apparence de l'encoche repliée. */
    notchStyle?: NotchStyle;
    /** Lâcher la fenêtre contre un bord de l'écran l'y ancre (oui si absent). */
    dockOnDrag?: boolean;
    /**
     * Dernier bord où la fenêtre a été ancrée, repris par le bouton « Ancrer ».
     * Tenu par le Rust à chaque enregistrement (gauche si absent).
     */
    lastDock?: DockEdge;
    /** Format de la fenêtre normale (Moyen si absent ; Personnalisé : taille libre). */
    windowSize?: SizePreset;
    /** Format du panneau de l'encoche (Petit si absent). */
    notchSize?: SizePreset;
    /** Grille du format personnalisé de l'encoche, en haut ou en bas de l'écran. */
    notchGrid?: GridShape;
    /** Raccourci global qui ouvre ou replie l'encoche (vide : aucun ; absent : par défaut). */
    toggleShortcut?: string;
  };
  layout: LayoutSettings;
  /** Réglages du module GitHub (absents d'une ancienne configuration). */
  github?: {
    /** Intervalle de rafraîchissement de l'activité, en minutes. */
    refreshMinutes: number;
  };
  /** Réglages du module Gmail (absents d'une ancienne configuration). */
  gmail?: {
    /** Intervalle de rafraîchissement des non lus, en minutes. */
    refreshMinutes: number;
    /** Notification pour chaque nouveau message. */
    notifyNew: boolean;
  };
  /** Réglages du module Tickets assignés (absents d'une ancienne configuration). */
  trello?: {
    /** Intervalle de rafraîchissement des cartes, en minutes. */
    refreshMinutes: number;
  };
  /** Thème et mode clair ou sombre (absents d'une ancienne configuration). */
  appearance?: AppearanceSettings;
  /** Préréglages d'apparence, par ordre d'enregistrement (aucun si absent). */
  appearancePresets?: AppearancePreset[];
}

/** Sections que le Rust garde sans les lire : leur forme n'est vérifiée qu'ici. */
const OPAQUE_SECTIONS = ["github", "gmail", "trello", "appearance"] as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Applique les défauts de l'interface aux sections que le Rust ne lit pas
 * (voir docs/adr/0001-config-opaque-et-modifications-par-section.md) : une
 * disposition absente ou illisible devient la disposition par défaut, une
 * section de module illisible disparaît (chaque module a ses propres défauts).
 */
function withDefaults(raw: Config): Config {
  const config = { ...raw };
  const layout: unknown = config.layout;
  if (!isObject(layout) || !Array.isArray(layout.pages)) {
    config.layout = { pages: structuredClone(DEFAULT_PAGES) };
  } else if (!config.layout.pages.some((page) => page.notch)) {
    // Configuration d'avant la page de l'encoche : on l'ajoute à la fin.
    config.layout = { ...config.layout, pages: [...config.layout.pages, defaultNotchPage()] };
  }
  for (const key of OPAQUE_SECTIONS) {
    if (key in config && !isObject(config[key])) delete config[key];
  }
  return config;
}

/** Lit la configuration actuelle. */
export async function getSettings(): Promise<Config> {
  return withDefaults(await call("settings_get"));
}

/** Section de premier niveau de la configuration (voir « Configuration » dans GLOSSARY.md). */
export type Section = Exclude<keyof Config, "version">;

/**
 * Remplace une section de la configuration ; elle s'applique tout de suite.
 * Renvoie la configuration à jour, avec les changements faits ailleurs (encoche…).
 */
export async function updateSection(section: Section, value: unknown): Promise<Config> {
  return withDefaults(await call("settings_update", { section, value }));
}

/** Indique si l'application se lance à l'ouverture de la session. */
export function getAutostart(): Promise<boolean> {
  return call("window_autostart_get");
}

/** Active ou désactive le lancement à l'ouverture de la session. */
export function setAutostart(enabled: boolean): Promise<void> {
  return call("window_autostart_set", { enabled });
}
