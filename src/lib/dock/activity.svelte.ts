// Activité en direct montrée dans l'encoche repliée, comme boring.notch :
// le morceau en cours, ou à défaut le minuteur qui tourne.
import { logError } from "../logging";
import { ALERT_EVENT, type Alert } from "../modules/alerts";
import { controlMusic, getNowPlaying, type NowPlaying } from "../modules/music";
import { listRuns, onTimersChanged, type TimerRun, type TimerRuns } from "../modules/timers";
import { onEvent } from "../events";
import { poll } from "../polling";

export type Activity =
  | { kind: "music"; track: NowPlaying }
  | { kind: "timer"; run: TimerRun }
  | { kind: "stopwatch"; tileId: string }
  | { kind: "alert"; alert: Alert }
  | null;

/** Durée pendant laquelle une alerte d'une autre application reste dans l'encoche. */
export const ALERT_SHOW_MS = 6000;

/** Intervalle de lecture du morceau en cours. */
const MUSIC_POLL_MS = 2000;

/**
 * Temps pendant lequel un morceau mis en pause reste dans l'encoche, avec son
 * bouton lecture, pour pouvoir le relancer.
 */
export const PAUSE_GRACE_MS = 2 * 60 * 1000;

/**
 * Choisit l'activité à montrer : une alerte récente d'abord, puis un morceau en
 * lecture (ou mis en pause depuis peu, si `keepPaused`), puis le minuteur en marche
 * qui finit le plus tôt, sinon le chronomètre en marche (tuile `stopwatchTile`), sinon rien.
 */
export function pickActivity(
  track: NowPlaying | null,
  runs: TimerRuns,
  keepPaused = false,
  stopwatchTile: string | null = null,
  alert: Alert | null = null,
): Activity {
  if (alert) return { kind: "alert", alert };
  if (track?.status === "playing" || (keepPaused && track?.status === "paused")) {
    return { kind: "music", track };
  }
  const running = Object.values(runs)
    .filter((run) => run.status === "running" && run.endsAt !== null)
    .sort((a, b) => (a.endsAt ?? 0) - (b.endsAt ?? 0));
  if (running.length > 0) return { kind: "timer", run: running[0] };
  return stopwatchTile ? { kind: "stopwatch", tileId: stopwatchTile } : null;
}

/**
 * Morceau et minuteurs actuels, tenus à jour par `watchActivity`. `playedAt` :
 * dernière fois que le morceau jouait (millisecondes depuis 1970, 0 : jamais).
 */
export const live = $state<{
  track: NowPlaying | null;
  runs: TimerRuns;
  playedAt: number;
  /** Alerte affichée dans l'encoche, le temps de `ALERT_SHOW_MS`. */
  alert: Alert | null;
}>({
  track: null,
  runs: {},
  playedAt: 0,
  alert: null,
});

/** Le morceau jouait il y a moins de `PAUSE_GRACE_MS` : il reste dans l'encoche. */
export function playedRecently(now: number): boolean {
  return live.playedAt > 0 && now - live.playedAt < PAUSE_GRACE_MS;
}

/**
 * Met en pause ou relance le morceau en cours. Le bouton change tout de suite ;
 * la lecture suivante du lecteur confirme son état.
 */
export async function togglePlayback(): Promise<void> {
  const track = live.track;
  if (!track) return;
  const previous = track.status;
  live.playedAt = Date.now();
  live.track = { ...track, status: previous === "playing" ? "paused" : "playing" };
  try {
    await controlMusic("playPause");
  } catch (e) {
    if (live.track?.title === track.title) live.track = { ...live.track, status: previous };
    void logError("encoche", e);
  }
}

/** Suit le morceau en cours et les minuteurs. Renvoie la fonction d'arrêt. */
export function watchActivity(): () => void {
  // Sans lecteur de musique joignable, l'erreur revient à chaque lecture : elle
  // n'est notée qu'une fois, jusqu'à ce que la lecture remarche.
  let failing = false;
  const stopPolling = poll(async () => {
    try {
      live.track = await getNowPlaying();
      if (live.track?.status === "playing") live.playedAt = Date.now();
      failing = false;
    } catch (e) {
      live.track = null;
      if (!failing) void logError("encoche", e);
      failing = true;
    }
  }, MUSIC_POLL_MS);
  const stopTimers = onTimersChanged((runs) => {
    live.runs = runs;
  });
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  const stopAlerts = onEvent<Alert>(ALERT_EVENT, (alert) => {
    live.alert = alert;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      // Comparer par identifiant : `live` est un $state, donc son alerte est un proxy.
      if (live.alert?.id === alert.id) live.alert = null;
    }, ALERT_SHOW_MS);
  });
  listRuns()
    .then((runs) => {
      live.runs = runs ?? {};
    })
    .catch((e: unknown) => logError("encoche", e));
  return () => {
    stopPolling();
    stopTimers();
    stopAlerts();
    clearTimeout(hideTimer);
  };
}
