import type { Shortcut } from "../modules/launcher";
import type { TimerSettings } from "../modules/timers";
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
  /** Comptes à rebours d'une tuile des minuteurs. */
  timers?: TimerSettings[];
  /** Durées du mode Pomodoro d'une tuile des minuteurs. */
  pomodoro?: PomodoroSettings;
  /** Tâches d'une tuile de la liste de tâches. */
  todos?: Todo[];
  /** Masque les tâches terminées. */
  hideDone?: boolean;
  /** Affiche les secondes d'une tuile Horloge. */
  showSeconds?: boolean;
  /** Ville d'une tuile Météo (Caen si absente). */
  location?: Place;
}

/** Une page de tuiles (un onglet). */
export interface PageConfig {
  id: string;
  name: string;
  /** Écran d'accueil : affiché à l'ouverture, il ne peut pas être supprimé. */
  home?: boolean;
  tiles: TileConfig[];
}

/**
 * Disposition proposée au premier lancement : l'écran d'accueil (heure, météo à Caen,
 * tâches à faire), puis une page avec les autres modules.
 */
export const DEFAULT_PAGES: PageConfig[] = [
  {
    id: "accueil",
    name: "Accueil",
    home: true,
    tiles: [
      { id: "clock-1", kind: "clock", title: "Horloge", size: "2x1" },
      { id: "weather-1", kind: "weather", title: "Météo", size: "2x1" },
      { id: "todos-1", kind: "todos", title: "Tâches à faire", size: "2x2" },
    ],
  },
  {
    id: "page-1",
    name: "Principal",
    tiles: [
      { id: "launcher-1", kind: "launcher", title: "Raccourcis", size: "2x1" },
      { id: "processes-1", kind: "processes", title: "Processeur et mémoire", size: "2x1" },
      { id: "music-1", kind: "music", title: "Musique", size: "2x2" },
      { id: "timers-1", kind: "timers", title: "Minuteurs", size: "2x2" },
      { id: "github-1", kind: "github", title: "GitHub", size: "1x1" },
      { id: "gmail-1", kind: "gmail", title: "Gmail", size: "1x1" },
      { id: "claude-1", kind: "claude", title: "Claude", size: "1x1" },
    ],
  },
];
