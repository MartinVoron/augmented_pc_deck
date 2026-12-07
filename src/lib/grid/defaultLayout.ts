import type { GraphMetric } from "../modules/graphs";
import type { Habit } from "../modules/habits";
import type { Script } from "../modules/scripts";
import type { Shortcut } from "../modules/launcher";
import type { TimerSettings } from "../modules/timers";
import type { TrackedProject, Tracking } from "../modules/suivi";
import type { PomodoroSettings } from "../modules/timers/pomodoro";
import type { Todo } from "../modules/todos";
import type { Place } from "../modules/weather";
import type { TileKind } from "./registry";
import type { TileSize } from "./types";

/** Module affiché par une tuile (la liste est celle du registre des tuiles). */
export type { TileKind };

export interface TileConfig {
  id: string;
  kind: TileKind;
  title: string;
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
  /** Masque les tâches terminées. */
  hideDone?: boolean;
  /** Projets d'une tuile Temps par projet. */
  projects?: TrackedProject[];
  /** Projet suivi en ce moment, d'une tuile Temps par projet. */
  tracking?: Tracking | null;
  /** Affiche les secondes d'une tuile Horloge. */
  showSeconds?: boolean;
  /** Symboles d'une tuile Cours (BTC, ETH, AAPL, MSFT si absent). */
  symbols?: string[];
  /** Ville d'une tuile Météo (Caen si absente). */
  location?: Place;
  /** Mesures affichées d'une tuile Graphiques (toutes si absent). */
  metrics?: GraphMetric[];
  /** Adresses des flux d'une tuile Flux RSS. */
  feeds?: string[];
  /** Adresse https, chemin pointé et libellé d'une tuile API personnalisée. */
  apiUrl?: string;
  apiPath?: string;
  apiLabel?: string;
  /** Texte d'une tuile Bloc-notes. */
  note?: string;
  /** Couleur de fond propre à la tuile (`#rrggbb`) ; absente : celle du thème. */
  color?: string;
}

/** Une page de tuiles (un onglet). */
export interface PageConfig {
  id: string;
  name: string;
  /** Écran d'accueil : affiché à l'ouverture, il ne peut pas être supprimé. */
  home?: boolean;
  /**
   * Page de l'encoche : la seule affichée au survol de l'encoche, sans rail.
   * Elle se garnit depuis la fenêtre normale et ne peut pas être supprimée.
   */
  notch?: boolean;
  /** Couleur de l'icône de la page dans le rail (une couleur CSS) ; sans elle, celle du thème. */
  color?: string;
  tiles: TileConfig[];
}

/** Identifiant et nom (provisoire) de la page de l'encoche. */
export const NOTCH_PAGE_ID = "notch";
export const NOTCH_PAGE_NAME = "Page notch";

/** Page de l'encoche proposée au départ : l'heure et la musique en cours. */
export function defaultNotchPage(): PageConfig {
  return {
    id: NOTCH_PAGE_ID,
    name: NOTCH_PAGE_NAME,
    notch: true,
    tiles: [
      { id: "notch-clock", kind: "clock", title: "Horloge", size: "8x4" },
      { id: "notch-music", kind: "music", title: "Musique", size: "8x4" },
    ],
  };
}

/**
 * Disposition proposée au premier lancement : l'écran d'accueil (heure, météo à Caen,
 * tâches à faire), une page avec les autres modules, puis la page de l'encoche.
 */
export const DEFAULT_PAGES: PageConfig[] = [
  {
    id: "accueil",
    name: "Accueil",
    home: true,
    tiles: [
      { id: "clock-1", kind: "clock", title: "Horloge", size: "8x4" },
      { id: "weather-1", kind: "weather", title: "Météo", size: "8x4" },
      { id: "todos-1", kind: "todos", title: "Tâches à faire", size: "8x8" },
    ],
  },
  {
    id: "page-1",
    name: "Principal",
    tiles: [
      { id: "launcher-1", kind: "launcher", title: "Raccourcis", size: "8x4" },
      { id: "processes-1", kind: "processes", title: "Processeur et mémoire", size: "8x4" },
      { id: "music-1", kind: "music", title: "Musique", size: "8x8" },
      { id: "timers-1", kind: "timers", title: "Minuteurs", size: "8x8" },
      { id: "github-1", kind: "github", title: "GitHub", size: "4x4" },
      { id: "gmail-1", kind: "gmail", title: "Gmail", size: "4x4" },
      { id: "claude-1", kind: "claude", title: "Claude", size: "4x4" },
    ],
  },
  defaultNotchPage(),
];
