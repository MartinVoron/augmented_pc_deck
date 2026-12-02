// Données de démonstration des visuels : une configuration et des réponses du faux moteur
// plus fournies que celles des tests, pour que chaque tuile ait l'air vivante.
import type { Config, PageSettings } from "../../src/lib/modules/settings";
import { defaultConfig, type Overrides } from "../../src/lib/testing/fakeBackend";

const now = Date.now();
const minutes = (n: number) => now - n * 60e3;

/** Pochette en dégradé, dessinée en SVG (aucune image extérieure). */
const cover =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff6a88"/><stop offset=".5" stop-color="#7b5cff"/><stop offset="1" stop-color="#1fc8db"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="50" r="22" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3"/></svg>',
  );

const home: PageSettings = {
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
        { id: "a", text: "Relire la PR de l'encoche", done: false },
        { id: "b", text: "Appeler le garage", done: false },
        { id: "c", text: "Acheter du pain", done: true },
        { id: "d", text: "Préparer la réunion de lundi", done: false },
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
        { id: "s2", name: "Firefox", target: "C:\\firefox.exe" },
        { id: "s3", name: "Spotify", target: "C:\\Spotify.exe" },
        { id: "s4", name: "Documents", target: "C:\\Users\\Documents" },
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
};

const work: PageSettings = {
  id: "travail",
  name: "Travail",
  tiles: [
    { id: "github-2", kind: "github", title: "GitHub", size: "2x2" },
    { id: "gmail-2", kind: "gmail", title: "Gmail", size: "2x2" },
    { id: "claude-2", kind: "claude", title: "Claude", size: "2x2" },
    {
      id: "launcher-2",
      kind: "launcher",
      title: "Outils",
      size: "2x1",
      shortcuts: [
        { id: "w1", name: "Terminal", target: "C:\\wt.exe" },
        { id: "w2", name: "VS Code", target: "C:\\Code.exe" },
        { id: "w3", name: "GitHub", target: "https://github.com" },
      ],
    },
    { id: "processes-2", kind: "processes", title: "Processeur et mémoire", size: "2x1" },
    {
      id: "timers-2",
      kind: "timers",
      title: "Concentration",
      size: "2x1",
      timers: [{ id: "f1", name: "Sprint", durationSecs: 1500 }],
    },
  ],
};

const relax: PageSettings = {
  id: "detente",
  name: "Détente",
  tiles: [
    { id: "music-3", kind: "music", title: "Musique", size: "2x2" },
    { id: "weather-3", kind: "weather", title: "Météo", size: "2x2" },
    { id: "clock-3", kind: "clock", title: "Horloge", size: "2x2", showSeconds: true },
  ],
};

const notch: PageSettings = {
  id: "notch",
  name: "Page notch",
  notch: true,
  tiles: [
    { id: "clock-n", kind: "clock", title: "Horloge", size: "2x1" },
    { id: "music-n", kind: "music", title: "Musique", size: "2x2" },
    { id: "claude-n", kind: "claude", title: "Claude", size: "1x1" },
    { id: "gmail-n", kind: "gmail", title: "Gmail", size: "1x1" },
  ],
};

/** Configuration de démonstration, au thème donné. */
export function demoConfig(theme: "glass" | "dark" | "light" = "glass"): Config {
  const config = defaultConfig();
  return {
    ...config,
    window: { ...config.window, notchSize: "medium" },
    layout: { pages: [home, work, relax, notch] },
    appearance: { theme, blur: 100 },
  };
}

const pr = (title: string, repo: string, number: number | null, hours: number) => ({
  title,
  repo,
  number,
  url: "#",
  updatedAt: new Date(now - hours * 3600e3).toISOString(),
  kind: "pullRequest" as const,
  reason: null,
});
const section = <T>(items: T[]) => ({ items, total: items.length, error: null });

/** Réponses du faux moteur pour la démonstration. */
export function demoReplies(config: Config): Overrides {
  let current = config;
  return {
    app_version: "1.0.0",
    settings_get: () => current,
    settings_update: ({ section: key, value }) => {
      current = { ...current, [key]: JSON.parse(JSON.stringify(value)) };
      return current;
    },
    claude_events: [
      {
        id: 3,
        kind: "waiting",
        project: "augmented_pc_deck",
        message: "Claude attend ta réponse",
        receivedAt: minutes(2),
        sessionId: "s1",
      },
      {
        id: 2,
        kind: "done",
        project: "site-perso",
        message: "Terminé",
        receivedAt: minutes(15),
        sessionId: "s2",
      },
      {
        id: 1,
        kind: "done",
        project: "scripts",
        message: "Terminé",
        receivedAt: minutes(48),
        sessionId: "s3",
      },
    ],
    gmail_unread: {
      email: "moi@example.com",
      unread: 7,
      messages: [
        {
          id: "m1",
          from: "Banque",
          subject: "Votre relevé de novembre",
          snippet: "",
          receivedAt: minutes(5),
          url: "#",
        },
        {
          id: "m2",
          from: "Camille",
          subject: "Dîner samedi ?",
          snippet: "",
          receivedAt: minutes(40),
          url: "#",
        },
        {
          id: "m3",
          from: "GitHub",
          subject: "Nouvelle version publiée",
          snippet: "",
          receivedAt: minutes(95),
          url: "#",
        },
      ],
    } as never,
    github_activity: {
      reviewRequests: section([pr("Ajouter le thème verre", "moi/deck", 101, 1)]),
      myPullRequests: section([
        pr("Encoche à ressort", "moi/deck", 99, 3),
        pr("Tuile météo", "moi/deck", 97, 20),
      ]),
      assignedIssues: section([pr("Raccourci global sous Wayland", "moi/deck", 88, 26)]),
      notifications: section([pr("Version 1.0.0 publiée", "moi/deck", null, 2)]),
    } as never,
    music_now_playing: {
      title: "Midnight City",
      artist: "M83",
      album: "Hurry Up, We're Dreaming",
      source: "Spotify",
      status: "playing",
      positionMs: 95000,
      durationMs: 243000,
      updatedAt: now,
      thumbnail: cover,
      canPlayPause: true,
      canNext: true,
      canPrevious: true,
    },
    processes_list: [
      { pid: 77, name: "Code.exe", cpu: 6.5, memory: 900 * 1024 ** 2 },
      { pid: 31, name: "firefox.exe", cpu: 4.1, memory: 1450 * 1024 ** 2 },
      { pid: 58, name: "Spotify.exe", cpu: 1.9, memory: 310 * 1024 ** 2 },
      { pid: 10, name: "explorer.exe", cpu: 1.2, memory: 120 * 1024 ** 2 },
      { pid: 64, name: "Discord.exe", cpu: 0.8, memory: 420 * 1024 ** 2 },
      { pid: 42, name: "notepad.exe", cpu: 0.1, memory: 8 * 1024 ** 2 },
    ],
    weather_search: [
      { name: "Bayeux", detail: "Normandie, France", latitude: 49.28, longitude: -0.7 },
      { name: "Bayonne", detail: "Nouvelle-Aquitaine, France", latitude: 43.49, longitude: -1.47 },
    ],
  };
}
