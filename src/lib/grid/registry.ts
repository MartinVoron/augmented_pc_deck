// Registre des tuiles : tous les types de tuiles que le tableau de bord sait afficher.
// Ajouter un type de tuile : créer son module avec un fichier `tile.ts`, puis l'ajouter ici.
// L'ordre est celui du menu « Ajouter une tuile » et des sections des paramètres.
import { apiTile } from "../modules/api/tile";
import { bourseTile } from "../modules/bourse/tile";
import { calendarTile } from "../modules/calendar/tile";
import { claudeTile } from "../modules/claude/tile";
import { clipboardTile } from "../modules/clipboard/tile";
import { clockTile } from "../modules/clock/tile";
import { fenetresTile } from "../modules/fenetres/tile";
import { githubTile } from "../modules/github/tile";
import { gmailTile } from "../modules/gmail/tile";
import { graphsTile } from "../modules/graphs/tile";
import { habitsTile } from "../modules/habits/tile";
import { launcherTile } from "../modules/launcher/tile";
import { musicTile } from "../modules/music/tile";
import { networkTile } from "../modules/network/tile";
import { notesTile } from "../modules/notes/tile";
import { processesTile } from "../modules/processes/tile";
import { rssTile } from "../modules/rss/tile";
import { scriptsTile } from "../modules/scripts/tile";
import { suiviTile } from "../modules/suivi/tile";
import { timersTile } from "../modules/timers/tile";
import { trelloTile } from "../modules/trello/tile";
import { todosTile } from "../modules/todos/tile";
import { weatherTile } from "../modules/weather/tile";
import type { TileDefinition } from "./tileDefinition";

export const TILES = {
  launcher: launcherTile,
  processes: processesTile,
  fenetres: fenetresTile,
  graphs: graphsTile,
  network: networkTile,
  timers: timersTile,
  todos: todosTile,
  habits: habitsTile,
  suivi: suiviTile,
  notes: notesTile,
  music: musicTile,
  github: githubTile,
  gmail: gmailTile,
  trello: trelloTile,
  calendar: calendarTile,
  claude: claudeTile,
  clipboard: clipboardTile,
  clock: clockTile,
  weather: weatherTile,
  bourse: bourseTile,
  rss: rssTile,
  scripts: scriptsTile,
  api: apiTile,
} satisfies Record<string, TileDefinition>;

/** Type de tuile : la clé d'une entrée du registre. */
export type TileKind = keyof typeof TILES;

/** Tous les types de tuiles, dans l'ordre du registre. */
export const TILE_KINDS = Object.keys(TILES) as TileKind[];

/** Vrai si `kind` est un type de tuile connu (une config plus récente peut en contenir d'autres). */
export function isTileKind(kind: string): kind is TileKind {
  return Object.hasOwn(TILES, kind);
}
