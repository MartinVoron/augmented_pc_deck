import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TimerRun, TimerRuns } from "../modules/timers";
import { controlMusic, getNowPlaying, type NowPlaying } from "../modules/music";
import { listRuns } from "../modules/timers";
import {
  ALERT_SHOW_MS,
  live,
  pickActivity,
  togglePlayback,
  watchActivity,
} from "./activity.svelte";
import { ALERT_EVENT, type Alert } from "../modules/alerts";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
const handlers = new Map<string, (event: { payload: unknown }) => void>();
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    handlers.set(name, handler);
    return () => handlers.delete(name);
  }),
  emit: vi.fn(),
}));
vi.mock("../modules/music", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../modules/music")>()),
  controlMusic: vi.fn(),
  getNowPlaying: vi.fn(),
}));
vi.mock("../modules/timers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../modules/timers")>()),
  listRuns: vi.fn(),
  onTimersChanged: vi.fn(() => () => {}),
}));

function run(name: string, endsAt: number | null): TimerRun {
  return { name, status: "running", durationMs: 60000, remainingMs: 60000, endsAt };
}

const playing: NowPlaying = {
  title: "Titre",
  artist: "Artiste",
  album: "",
  source: "Spotify",
  status: "playing",
  positionMs: 0,
  durationMs: 1000,
  updatedAt: 0,
  thumbnail: null,
  canPlayPause: true,
  canNext: true,
  canPrevious: true,
};

describe("pickActivity : minuteurs sans fin connue", () => {
  it("ignore les minuteurs sans date de fin et prend le plus proche", () => {
    const runs: TimerRuns = {
      a: run("Sans fin", null),
      b: run("Tard", 5000),
      c: run("Tôt", 1000),
    };
    const activity = pickActivity(null, runs);
    expect(activity).toEqual({ kind: "timer", run: runs.c });
  });
});

describe("togglePlayback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    live.track = null;
  });

  it("ne fait rien sans morceau", async () => {
    await togglePlayback();
    expect(controlMusic).not.toHaveBeenCalled();
  });

  it("bascule l'état tout de suite et l'envoie au lecteur", async () => {
    vi.mocked(controlMusic).mockResolvedValue(undefined);
    live.track = { ...playing };
    await togglePlayback();
    expect(controlMusic).toHaveBeenCalledWith("playPause");
    expect(live.track?.status).toBe("paused");
  });

  it("revient à l'état précédent si le lecteur échoue", async () => {
    vi.mocked(controlMusic).mockRejectedValue(new Error("lecteur absent"));
    live.track = { ...playing };
    await togglePlayback();
    expect(live.track?.status).toBe("playing");
  });

  it("ne revient pas en arrière si un autre morceau a pris la place", async () => {
    vi.mocked(controlMusic).mockImplementation(async () => {
      live.track = { ...playing, title: "Autre" };
      throw new Error("trop tard");
    });
    live.track = { ...playing };
    await togglePlayback();
    expect(live.track?.title).toBe("Autre");
  });
});

describe("watchActivity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listRuns).mockResolvedValue(undefined as unknown as TimerRuns);
    vi.mocked(getNowPlaying).mockResolvedValue(null);
    live.alert = null;
    live.runs = {};
  });

  it("démarre avec des minuteurs vides quand la liste est absente", async () => {
    const stop = watchActivity();
    await vi.waitFor(() => expect(listRuns).toHaveBeenCalled());
    expect(live.runs).toEqual({});
    stop();
  });

  it("efface l'alerte après son délai", async () => {
    const stop = watchActivity();
    await vi.waitFor(() => expect(handlers.has(ALERT_EVENT)).toBe(true));
    vi.useFakeTimers();
    const alert: Alert = { id: 9, app: "Mail", title: "t", body: "b", receivedAt: 0 };
    handlers.get(ALERT_EVENT)?.({ payload: alert });
    expect(live.alert).toEqual(alert);
    vi.advanceTimersByTime(ALERT_SHOW_MS + 10);
    expect(live.alert).toBeNull();
    vi.useRealTimers();
    stop();
  });
});
