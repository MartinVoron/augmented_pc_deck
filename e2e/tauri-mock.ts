// Faux moteur Tauri pour les tests Playwright.
//
// L'interface appelle le Rust par `window.__TAURI_INTERNALS__.invoke`. Dans le navigateur,
// cet objet n'existe pas : on l'installe avant le chargement de la page, avec des réponses
// de test pour chaque commande. Les appels sont notés dans `window.__TAURI_MOCK__.calls`
// pour que les tests vérifient, par exemple, ce qui a été enregistré.

import type { Page } from "@playwright/test";
import type { Config } from "../src/lib/modules/settings";

/** Réponses des commandes, par nom de commande (voir `src-tauri/src/lib.rs`). */
export type MockResponses = Record<string, unknown>;

/** Un appel reçu par le faux moteur. */
export interface MockCall {
  cmd: string;
  args: Record<string, unknown> | undefined;
}

/** Configuration de départ : une page d'accueil avec une tuile de chaque sorte. */
export function defaultConfig(): Config {
  return {
    version: 3,
    general: { language: "fr", notificationsEnabled: true },
    window: {
      alwaysOnTop: false,
      fullscreen: false,
      dock: "none",
      notchStyle: "logo",
      dockOnDrag: true,
    },
    layout: {
      pages: [
        {
          id: "accueil",
          name: "Accueil",
          home: true,
          tiles: [
            { id: "clock-1", kind: "clock", title: "Horloge", size: "2x1" },
            { id: "weather-1", kind: "weather", title: "Météo", size: "2x1" },
            { id: "claude-1", kind: "claude", title: "Claude", size: "1x1" },
            { id: "gmail-1", kind: "gmail", title: "Gmail", size: "1x1" },
            {
              id: "todos-1",
              kind: "todos",
              title: "Tâches à faire",
              size: "2x2",
              todos: [
                { id: "a", text: "Relire les PR", done: false },
                { id: "b", text: "Acheter du pain", done: true },
              ],
            },
            { id: "music-1", kind: "music", title: "Musique", size: "2x2" },
            { id: "processes-1", kind: "processes", title: "Processeur et mémoire", size: "2x1" },
            {
              id: "launcher-1",
              kind: "launcher",
              title: "Raccourcis",
              size: "2x1",
              shortcuts: [
                { id: "s1", name: "VS Code", target: "C:\\Code.exe" },
                { id: "s2", name: "Documents", target: "C:\\Users\\Documents" },
              ],
            },
            { id: "github-1", kind: "github", title: "GitHub", size: "1x1" },
            {
              id: "timers-1",
              kind: "timers",
              title: "Minuteurs",
              size: "1x1",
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

/** Réponses par défaut : un compte GitHub et Gmail connectés, de la musique en cours… */
export function defaultResponses(config: Config = defaultConfig()): MockResponses {
  const now = Date.now();
  const item = (title: string, number: number | null) => ({
    title,
    repo: "moi/deck",
    number,
    url: "#",
    updatedAt: new Date(now - 3600e3).toISOString(),
    kind: "pullRequest",
    reason: null,
  });
  const section = (items: unknown[]) => ({ items, total: items.length, error: null });
  return {
    app_version: "0.1.0",
    settings_get: config,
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
    gmail_unread: { email: "moi@example.com", unread: 7, messages: [] },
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
    timers_list: {},
    launcher_icon: null,
    notifications_is_enabled: true,
    window_autostart_get: false,
  };
}

/**
 * Installe le faux moteur dans la page, avant tout chargement.
 * `overrides` remplace des réponses ; une valeur `{ __error: { code, message } }`
 * fait échouer la commande comme le ferait le Rust.
 */
export async function installTauriMock(page: Page, overrides: MockResponses = {}): Promise<void> {
  const responses = { ...defaultResponses(), ...overrides };
  await page.addInitScript((initial: MockResponses) => {
    const responses: Record<string, unknown> = initial;
    const SAVED_CONFIG = "tauri-mock:config";
    const saved = sessionStorage.getItem(SAVED_CONFIG);
    if (saved) responses.settings_get = JSON.parse(saved);
    const calls: { cmd: string; args: unknown }[] = [];
    const callbacks = new Map<number, (data: unknown) => void>();
    const listeners = new Map<string, number[]>();
    let nextId = 1;

    // Tauri transmet les données en JSON : on fait pareil (structuredClone refuse les
    // objets réactifs de Svelte, que JSON accepte).
    const viaJson = <T>(value: T): T =>
      value === undefined ? value : JSON.parse(JSON.stringify(value));

    function isError(value: unknown): value is { __error: unknown } {
      return typeof value === "object" && value !== null && "__error" in value;
    }

    async function invoke(cmd: string, args: Record<string, unknown> = {}) {
      calls.push({ cmd, args: viaJson(args) });
      if (cmd === "plugin:event|listen") {
        const list = listeners.get(String(args.event)) ?? [];
        list.push(Number(args.handler));
        listeners.set(String(args.event), list);
        return Number(args.handler);
      }
      if (cmd === "settings_update") {
        // Comme le Rust : remplace une section, puis renvoie la configuration à jour.
        // Comme le fichier config.json, elle survit au rechargement de la page (le temps du test).
        const config = {
          ...(responses.settings_get as Record<string, unknown>),
          [String(args.section)]: viaJson(args.value),
        };
        responses.settings_get = config;
        sessionStorage.setItem(SAVED_CONFIG, JSON.stringify(config));
        return viaJson(config);
      }
      if (cmd in responses) {
        const value = responses[cmd];
        if (isError(value)) throw value.__error;
        return viaJson(value);
      }
      // Commandes sans réponse utile (fenêtre, journal, actions) : rien à renvoyer.
      return null;
    }

    Object.assign(window, {
      __TAURI_INTERNALS__: {
        metadata: {
          currentWindow: { label: "main" },
          currentWebview: { windowLabel: "main", label: "main" },
        },
        invoke,
        transformCallback(callback: (data: unknown) => void) {
          const id = nextId++;
          callbacks.set(id, callback);
          return id;
        },
        unregisterCallback(id: number) {
          callbacks.delete(id);
        },
        convertFileSrc: (path: string) => path,
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: {
        unregisterListener(event: string, id: number) {
          listeners.set(
            event,
            (listeners.get(event) ?? []).filter((handler) => handler !== id),
          );
        },
      },
      __TAURI_MOCK__: {
        calls,
        responses,
        /** Envoie un évènement du Rust vers l'interface. */
        emit(event: string, payload: unknown) {
          for (const handler of listeners.get(event) ?? []) {
            callbacks.get(handler)?.({ event, id: handler, payload });
          }
        },
      },
    });
  }, responses);
}

/** Appels reçus par le faux moteur, éventuellement filtrés par commande. */
export async function tauriCalls(page: Page, cmd?: string): Promise<MockCall[]> {
  const calls = await page.evaluate(
    () => (window as unknown as { __TAURI_MOCK__: { calls: MockCall[] } }).__TAURI_MOCK__.calls,
  );
  return cmd ? calls.filter((call) => call.cmd === cmd) : calls;
}

/** Configuration enregistrée après la dernière modification de l'interface (`settings_update`). */
export async function savedConfig(page: Page): Promise<Config | undefined> {
  if ((await tauriCalls(page, "settings_update")).length === 0) return undefined;
  return page.evaluate(
    () =>
      (window as unknown as { __TAURI_MOCK__: { responses: { settings_get: Config } } })
        .__TAURI_MOCK__.responses.settings_get,
  );
}

/** Envoie un évènement Tauri à l'interface, comme le ferait le Rust. */
export async function emitTauriEvent(page: Page, event: string, payload: unknown): Promise<void> {
  await page.evaluate(
    ([event, payload]) =>
      (
        window as unknown as { __TAURI_MOCK__: { emit(e: string, p: unknown): void } }
      ).__TAURI_MOCK__.emit(event as string, payload),
    [event, payload] as const,
  );
}
