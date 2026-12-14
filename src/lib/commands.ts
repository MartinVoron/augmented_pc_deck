// Table des commandes Tauri : nom, arguments et résultat de chacune.
// Elle doit correspondre exactement à `generate_handler![…]` dans src-tauri/src/lib.rs
// (un test le vérifie). `call` n'accepte que ces noms, avec ces arguments.
import type { DockStatus } from "./dock";
import type { ClaudeEvent, ClaudeStatus } from "./modules/claude";
import type { ClipEntry } from "./modules/clipboard";
import type { GithubAccount, GithubActivity } from "./modules/github";
import type { CalendarAccount, Agenda } from "./modules/calendar";
import type { GmailAccount, Inbox } from "./modules/gmail";
import type { TrelloAccount, TrelloCards } from "./modules/trello";
import type { MusicAction, NowPlaying } from "./modules/music";
import type { GpuUsage } from "./modules/graphs";
import type { NetworkTotals } from "./modules/network";
import type { SnapPosition } from "./modules/fenetres";
import type { ProcessInfo, Usage } from "./modules/processes";
import type { Config, Section } from "./modules/settings";
import type { TimerAlert, TimerRun, TimerRuns } from "./modules/timers";
import type { Feed } from "./modules/rss";
import type { Forecast, Place } from "./modules/weather";
import type { Quote } from "./modules/bourse";
import type { AppNotification } from "./notifications";
import type { ShortcutStatus } from "./shortcut";

/** Pas d'argument. */
type None = undefined;

/** Décrit une commande : ses arguments `A` et son résultat `R` (n'existe qu'en type). */
function command<A, R>(): { args: A; result: R } {
  return {} as { args: A; result: R };
}

export const COMMANDS = {
  app_version: command<None, string>(),
  notifications_send: command<{ notification: AppNotification }, boolean>(),

  settings_get: command<None, Config>(),
  settings_update: command<{ section: Section; value: unknown }, Config>(),
  appearance_background_import: command<{ path: string }, string>(),
  appearance_background_path: command<{ name: string }, string>(),
  appearance_background_read: command<{ name: string }, string>(),
  appearance_background_remove: command<{ name: string }, void>(),
  appearance_background_store: command<{ dataUrl: string }, string>(),
  appearance_preset_read: command<{ path: string }, string>(),
  appearance_preset_write: command<{ path: string; content: string }, void>(),
  window_autostart_get: command<None, boolean>(),
  window_autostart_set: command<{ enabled: boolean }, void>(),
  shortcut_status: command<None, ShortcutStatus>(),

  dock_status: command<None, DockStatus>(),
  dock_hold: command<{ held: boolean }, void>(),
  dock_reduce_motion: command<{ reduced: boolean }, void>(),
  dock_set_notch: command<{ length: number }, void>(),
  dock_set_panel: command<{ width: number; height: number }, void>(),
  dock_pointer: command<{ inside: boolean }, void>(),
  dock_collapse: command<None, void>(),

  launcher_launch: command<{ target: string; args: string }, void>(),
  launcher_icon: command<{ target: string }, string | null>(),
  launcher_read_image: command<{ path: string }, string>(),

  scripts_run: command<{ program: string; args: string }, void>(),

  processes_usage: command<None, Usage>(),
  processes_list: command<None, ProcessInfo[]>(),
  processes_kill: command<{ pid: number; name: string }, void>(),
  fenetres_snap: command<{ position: SnapPosition }, void>(),
  graphs_gpu: command<None, GpuUsage | null>(),
  network_totals: command<None, NetworkTotals>(),
  network_latency: command<None, number | null>(),

  timers_list: command<None, TimerRuns>(),
  timers_start: command<
    { key: string; name: string; durationMs: number; alert: TimerAlert | null },
    TimerRun
  >(),
  timers_pause: command<{ key: string }, void>(),
  timers_reset: command<{ key: string }, void>(),

  music_now_playing: command<None, NowPlaying | null>(),
  music_control: command<{ action: MusicAction }, void>(),

  clipboard_history: command<None, ClipEntry[]>(),
  clipboard_copy: command<{ text: string }, void>(),

  weather_forecast: command<{ latitude: number; longitude: number }, Forecast>(),
  weather_search: command<{ name: string }, Place[]>(),
  rss_fetch: command<{ urls: string[] }, Feed[]>(),
  api_fetch: command<{ url: string }, unknown>(),
  bourse_quotes: command<{ symbols: string[] }, Quote[]>(),

  github_connect: command<{ token: string }, GithubAccount>(),
  github_account: command<None, GithubAccount | null>(),
  github_disconnect: command<None, void>(),
  github_activity: command<None, GithubActivity>(),

  trello_connect: command<{ key: string; token: string }, TrelloAccount>(),
  trello_account: command<None, TrelloAccount | null>(),
  trello_disconnect: command<None, void>(),
  trello_cards: command<None, TrelloCards>(),

  gmail_connect: command<{ clientId: string; clientSecret: string }, GmailAccount>(),
  gmail_account: command<None, GmailAccount | null>(),
  gmail_disconnect: command<None, void>(),
  gmail_unread: command<{ notify: boolean }, Inbox>(),
  calendar_connect: command<{ clientId: string; clientSecret: string }, CalendarAccount>(),
  calendar_account: command<None, CalendarAccount | null>(),
  calendar_disconnect: command<None, void>(),
  calendar_agenda: command<{ from: string; to: string }, Agenda>(),

  claude_status: command<None, ClaudeStatus>(),
  claude_install_hook: command<None, ClaudeStatus>(),
  claude_regenerate_token: command<None, ClaudeStatus>(),
  claude_events: command<None, ClaudeEvent[]>(),
  claude_clear: command<None, void>(),
};

export type Commands = typeof COMMANDS;
export type CommandName = keyof Commands;
export type CommandArgs<K extends CommandName> = Commands[K]["args"];
export type CommandResult<K extends CommandName> = Commands[K]["result"];
