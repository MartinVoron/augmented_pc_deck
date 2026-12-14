// Faux moteur Tauri, partagé par les tests vitest et Playwright.
//
// Il répond à chaque commande de la table (`commands.ts`) avec une valeur de test,
// garde une vraie configuration en mémoire (`settings_get`, `settings_update`) et
// note les appels. Un test ne change que les réponses qui le concernent.
// Ce fichier ne doit rien importer d'autre que des types : Playwright le charge côté Node.

import type { CommandArgs, CommandName, CommandResult } from "../commands";
import type { ActivityItem } from "../modules/github";
import type { Config } from "../modules/settings";

/** Échec d'une commande, comme le renverrait le Rust. */
export interface Failure {
  __error: { code: string; message: string };
}

/** Fait échouer une commande avec un code et un message. */
export function fail(code: string, message: string): Failure {
  return { __error: { code, message } };
}

/** Réponse d'une commande : une valeur, une fonction de ses arguments, ou un échec. */
export type Reply<K extends CommandName> =
  | CommandResult<K>
  | ((args: CommandArgs<K>) => CommandResult<K> | Failure | Promise<CommandResult<K> | Failure>)
  | Failure;

/** Réponses à remplacer, par nom de commande. */
export type Overrides = { [K in CommandName]?: Reply<K> };

type Replies = { [K in CommandName]: Reply<K> };

/** Un appel reçu. */
export interface FakeCall {
  cmd: string;
  args: Record<string, unknown> | undefined;
}

export interface FakeBackend {
  /** Reçoit un appel, comme `invoke` de Tauri. */
  invoke(cmd: string, args?: Record<string, unknown>): Promise<unknown>;
  /** Configuration actuelle, telle que le Rust l'enregistrerait. */
  readonly config: Config;
  /** Tous les appels reçus, dans l'ordre. */
  readonly calls: FakeCall[];
  /** Arguments des appels reçus par une commande. */
  callsTo(cmd: string): (Record<string, unknown> | undefined)[];
  /** Change la réponse d'une commande. */
  set<K extends CommandName>(cmd: K, reply: Reply<K>): void;
}

/**
 * Comme le Rust (`WindowSettings::remember_dock`) : le dernier bord suit le bord
 * actuel, et une copie de l'interface ne le change pas.
 */
function rememberDock(config: Config, before: Config) {
  const window = config.window;
  if (!window) return;
  const last = before.window?.lastDock ?? window.lastDock;
  window.lastDock = window.dock && window.dock !== "none" ? window.dock : last;
  if (!window.lastDock || window.lastDock === "none") window.lastDock = "left";
}

/** Configuration de départ : une page d'accueil avec une tuile de chaque sorte. */
export function defaultConfig(): Config {
  return {
    version: 4,
    general: { language: "fr", notificationsEnabled: true, focusMode: false },
    window: {
      alwaysOnTop: false,
      fullscreen: false,
      dock: "none",
      notchStyle: "logo",
      dockOnDrag: true,
      lastDock: "left",
      windowSize: "medium",
      notchSize: "small",
      notchGrid: { columns: 4, rows: 2 },
      toggleShortcut: "Ctrl+Alt+Space",
    },
    layout: {
      pages: [
        {
          id: "accueil",
          name: "Accueil",
          home: true,
          tiles: [
            { id: "clock-1", kind: "clock", title: "Horloge", size: "8x4" },
            { id: "weather-1", kind: "weather", title: "Météo", size: "8x4" },
            { id: "claude-1", kind: "claude", title: "Claude", size: "4x4" },
            { id: "gmail-1", kind: "gmail", title: "Gmail", size: "4x4" },
            {
              id: "todos-1",
              kind: "todos",
              title: "Tâches à faire",
              size: "8x8",
              todos: [
                { id: "a", text: "Relire les PR", done: false },
                { id: "b", text: "Acheter du pain", done: true },
              ],
            },
            { id: "music-1", kind: "music", title: "Musique", size: "8x8" },
            { id: "processes-1", kind: "processes", title: "Processeur et mémoire", size: "8x4" },
            {
              id: "launcher-1",
              kind: "launcher",
              title: "Raccourcis",
              size: "8x4",
              shortcuts: [
                { id: "s1", name: "VS Code", target: "C:\\Code.exe" },
                { id: "s2", name: "Documents", target: "C:\\Users\\Documents" },
              ],
            },
            { id: "github-1", kind: "github", title: "GitHub", size: "4x4" },
            {
              id: "timers-1",
              kind: "timers",
              title: "Minuteurs",
              size: "4x4",
              timers: [{ id: "t1", name: "Thé", durationSecs: 240 }],
            },
          ],
        },
        { id: "travail", name: "Travail", tiles: [] },
      ],
    },
    github: { refreshMinutes: 5 },
    gmail: { refreshMinutes: 2, notifyNew: false },
  };
}

/** Réponses par défaut : comptes GitHub et Gmail connectés, musique en cours… */
function defaultReplies(): Omit<Replies, "settings_get" | "settings_update"> {
  const now = Date.now();
  const item = (title: string, number: number | null): ActivityItem => ({
    title,
    repo: "moi/deck",
    number,
    url: "#",
    updatedAt: new Date(now - 3600e3).toISOString(),
    kind: "pullRequest",
    reason: null,
  });
  const section = (items: ActivityItem[]) => ({ items, total: items.length, error: null });
  const responses: Omit<Replies, "settings_get" | "settings_update"> = {
    app_version: "0.1.0",
    dock_status: { edge: "none", expanded: false },
    weather_forecast: {
      current: { temperature: 9.2, feelsLike: 7, code: 61, isDay: true, wind: 14 },
      days: [
        { date: "2026-11-28", code: 61, min: 5, max: 10 },
        { date: "2026-11-29", code: 3, min: 4, max: 9 },
        { date: "2026-11-30", code: 1, min: 2, max: 8 },
      ],
    },
    claude_events: [
      {
        id: 1,
        kind: "waiting",
        project: "augmented_pc_deck",
        message: "Claude attend ta réponse",
        receivedAt: now - 120e3,
        sessionId: "s1",
      },
    ],
    claude_status: {
      server: { state: "listening" },
      port: 47821,
      scriptPath: "",
      scriptInstalled: true,
      settingsSnippet: "",
      settingsFile: "",
    },
    gmail_account: { email: "moi@example.com" },
    calendar_account: { email: "moi@example.com" },
    calendar_agenda: {
      email: "moi@example.com",
      events: [
        {
          id: "e1",
          title: "Point d'équipe",
          start: new Date(now - 20 * 60e3).toISOString(),
          end: new Date(now + 25 * 60e3).toISOString(),
          allDay: false,
          url: "#",
        },
        {
          id: "e2",
          title: "Revue de la PR",
          start: new Date(now + 90 * 60e3).toISOString(),
          end: new Date(now + 120 * 60e3).toISOString(),
          allDay: false,
          url: "#",
        },
        {
          id: "e3",
          title: "Dentiste",
          start: new Date(now + 4 * 3600e3).toISOString(),
          end: new Date(now + 5 * 3600e3).toISOString(),
          allDay: false,
          url: "#",
        },
      ],
    },
    gmail_unread: { email: "moi@example.com", unread: 7, messages: [] },
    trello_account: { username: "moi", fullName: "Moi" },
    trello_cards: {
      total: 2,
      cards: [
        {
          name: "Refaire la page des paramètres",
          board: "Augmented PC Deck",
          url: "https://trello.com/c/refaire",
          due: new Date(Date.now() + 2 * 86_400_000).toISOString(),
          updatedAt: new Date(now).toISOString(),
        },
        {
          name: "Corriger le défilement",
          board: "Bugs",
          url: "https://trello.com/c/defilement",
          due: null,
          updatedAt: new Date(now).toISOString(),
        },
      ],
    },
    github_account: { login: "moi", name: "Moi", avatarUrl: "", htmlUrl: "#", scopes: null },
    github_activity: {
      reviewRequests: section([item("Ajouter le thème verre", 101)]),
      myPullRequests: section([item("Encoche à ressort", 99)]),
      assignedIssues: section([]),
      notifications: section([]),
    },
    music_now_playing: {
      title: "Midnight City",
      artist: "M83",
      album: "Hurry Up, We're Dreaming",
      source: "Spotify",
      site: null,
      status: "playing",
      positionMs: 95000,
      durationMs: 243000,
      updatedAt: now,
      thumbnail: null,
      canPlayPause: true,
      canNext: true,
      canPrevious: true,
    },
    processes_usage: {
      cpu: 23.5,
      memoryUsed: 11.2 * 1024 ** 3,
      memoryTotal: 32 * 1024 ** 3,
      disks: [{ name: "C:", used: 412 * 1024 ** 3, total: 1000 * 1024 ** 3 }],
    },
    processes_list: [],
    graphs_gpu: {
      name: "NVIDIA GeForce RTX 3060",
      usage: 45,
      memoryUsed: 2 * 1024 ** 3,
      memoryTotal: 12 * 1024 ** 3,
    },
    network_totals: { received: 0, transmitted: 0 },
    network_latency: 23,
    timers_list: {},
    launcher_icon: null,
    window_autostart_get: false,
    window_autostart_set: undefined,
    shortcut_status: { state: "active", command: "augmented-pc-deck --toggle-notch" },
    notifications_send: true,
    dock_hold: undefined,
    dock_reduce_motion: undefined,
    dock_set_notch: undefined,
    dock_set_panel: undefined,
    dock_pointer: undefined,
    dock_collapse: undefined,
    launcher_launch: undefined,
    launcher_read_image: "data:image/png;base64,AQID",
    scripts_run: undefined,
    appearance_background_import: "fond-1.png",
    appearance_background_path: "/fonds/fond-1.webm",
    appearance_background_read: "data:image/png;base64,AQID",
    appearance_background_remove: undefined,
    appearance_background_store: "fond-2.png",
    appearance_preset_read: "{}",
    appearance_preset_write: undefined,
    processes_kill: undefined,
    fenetres_snap: undefined,
    timers_start: ({ name, durationMs }) => ({
      name,
      status: "running",
      durationMs,
      remainingMs: durationMs,
      endsAt: Date.now() + durationMs,
    }),
    timers_pause: undefined,
    timers_reset: undefined,
    music_control: undefined,
    weather_search: [],
    rss_fetch: [],
    api_fetch: { valeur: 42 },
    bourse_quotes: [
      {
        symbol: "BTC-USD",
        name: "Bitcoin USD",
        price: 64210.5,
        changePercent: 1.25,
        currency: "USD",
        error: null,
      },
      {
        symbol: "ETH-USD",
        name: "Ethereum USD",
        price: 3120.4,
        changePercent: -0.4,
        currency: "USD",
        error: null,
      },
      {
        symbol: "AAPL",
        name: "Apple Inc.",
        price: 231.12,
        changePercent: 0,
        currency: "USD",
        error: null,
      },
      {
        symbol: "XXXX",
        name: "",
        price: null,
        changePercent: null,
        currency: "",
        error: "le symbole XXXX est introuvable",
      },
    ],
    clipboard_history: [],
    clipboard_copy: undefined,
    github_connect: () => responses.github_account as never,
    github_disconnect: undefined,
    trello_connect: () => responses.trello_account as never,
    trello_disconnect: undefined,
    gmail_connect: () => responses.gmail_account as never,
    gmail_disconnect: undefined,
    calendar_connect: () => responses.calendar_account as never,
    calendar_disconnect: undefined,
    claude_install_hook: () => responses.claude_status as never,
    claude_regenerate_token: () => responses.claude_status as never,
    claude_clear: undefined,
  };
  return responses;
}

function isFailure(value: unknown): value is Failure {
  return typeof value === "object" && value !== null && "__error" in value;
}

/** Copie par JSON, comme Tauri transmet les données (accepte les objets réactifs de Svelte). */
function viaJson<T>(value: T): T {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

/** Crée un faux moteur, avec `overrides` à la place des réponses par défaut. */
export function createFakeBackend(
  overrides: Overrides = {},
  initialConfig: Config = defaultConfig(),
): FakeBackend {
  let config = viaJson(initialConfig);
  const calls: FakeCall[] = [];
  const replies: Record<string, unknown> = {
    ...defaultReplies(),
    settings_get: () => config,
    settings_update: ({ section, value }: { section: string; value: unknown }) => {
      const before = config;
      config = { ...config, [section]: viaJson(value) };
      rememberDock(config, before);
      return config;
    },
    ...overrides,
  };

  return {
    async invoke(cmd, args) {
      calls.push({ cmd, args: viaJson(args) });
      if (!(cmd in replies)) return null;
      const reply = replies[cmd];
      if (isFailure(reply)) throw viaJson(reply.__error);
      const value = typeof reply === "function" ? await reply(viaJson(args ?? {})) : reply;
      if (isFailure(value)) throw viaJson(value.__error);
      return value === undefined ? null : viaJson(value);
    },
    get config() {
      return config;
    },
    calls,
    callsTo: (cmd) => calls.filter((call) => call.cmd === cmd).map((call) => call.args),
    set(cmd, reply) {
      replies[cmd] = reply;
    },
  };
}
