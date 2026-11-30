import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "./tauri";
import { createFeed, type Feed } from "./feed.svelte";

let cleanup: (() => void) | undefined;

/** Crée un flux comme le ferait une tuile, hors de tout composant. */
function start<T>(load: () => Promise<T>, intervalMs = () => 60_000, key?: () => unknown): Feed<T> {
  let feed!: Feed<T>;
  cleanup = $effect.root(() => {
    feed = createFeed(load, intervalMs, key);
  });
  flushSync();
  return feed;
}

describe("createFeed", () => {
  beforeEach(() => vi.useFakeTimers({ now: Date.parse("2026-11-30T12:00:00Z") }));
  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    vi.useRealTimers();
  });

  it("charge les données tout de suite", async () => {
    const feed = start(() => Promise.resolve("bonjour"));
    expect(feed.status).toBe("loading");

    await vi.advanceTimersByTimeAsync(0);

    expect(feed.status).toBe("ok");
    expect(feed.data).toBe("bonjour");
    expect(feed.updatedAt).toBe(Date.parse("2026-11-30T12:00:00Z"));
  });

  it("recharge à chaque délai écoulé", async () => {
    let count = 0;
    const feed = start(
      () => Promise.resolve(++count),
      () => 60_000,
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(feed.data).toBe(1);

    await vi.advanceTimersByTimeAsync(120_000);

    expect(feed.data).toBe(3);
  });

  it("repart avec le nouveau délai quand le réglage change", async () => {
    const load = vi.fn(() => Promise.resolve("ok"));
    let minutes = $state(5);
    start(load, () => minutes * 60_000);
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);

    minutes = 1;
    flushSync();
    await vi.advanceTimersByTimeAsync(60_000);

    // Un appel au changement de délai, puis un après une minute.
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("passe en erreur si le premier chargement échoue", async () => {
    const feed = start(() => Promise.reject(new AppError("other", "réseau coupé")));
    await vi.advanceTimersByTimeAsync(0);

    expect(feed.status).toBe("error");
    expect(feed.error).toBe("réseau coupé");
    expect(feed.data).toBeNull();
  });

  it("reconnaît un compte absent à son code, quel que soit le message", async () => {
    const feed = start(() => Promise.reject(new AppError("not_connected", "peu importe")));
    await vi.advanceTimersByTimeAsync(0);

    expect(feed.status).toBe("disconnected");
  });

  it("garde les dernières données si une actualisation échoue", async () => {
    let fail = false;
    const feed = start(() =>
      fail ? Promise.reject(new AppError("other", "hors ligne")) : Promise.resolve("données"),
    );
    await vi.advanceTimersByTimeAsync(0);
    const firstSuccess = feed.updatedAt;

    fail = true;
    await vi.advanceTimersByTimeAsync(60_000);

    expect(feed.status).toBe("error");
    expect(feed.data).toBe("données");
    expect(feed.error).toBe("hors ligne");
    expect(feed.updatedAt).toBe(firstSuccess);
  });

  it("efface l'erreur à la réussite suivante", async () => {
    let fail = true;
    const feed = start(() =>
      fail ? Promise.reject(new AppError("other", "hors ligne")) : Promise.resolve("données"),
    );
    await vi.advanceTimersByTimeAsync(0);

    fail = false;
    await vi.advanceTimersByTimeAsync(60_000);

    expect(feed.status).toBe("ok");
    expect(feed.error).toBe("");
  });

  it("signale une requête en cours", async () => {
    let finish!: (value: string) => void;
    const feed = start(() => new Promise<string>((resolve) => (finish = resolve)));
    expect(feed.loading).toBe(true);

    finish("fini");
    await vi.advanceTimersByTimeAsync(0);

    expect(feed.loading).toBe(false);
  });

  it("avance son horloge toutes les 30 secondes sans refaire de requête", async () => {
    const load = vi.fn(() => Promise.resolve("ok"));
    const feed = start(load, () => 3600_000);
    await vi.advanceTimersByTimeAsync(0);
    const before = feed.now;

    await vi.advanceTimersByTimeAsync(30_000);

    expect(feed.now - before).toBe(30_000);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("recharge tout de suite à la demande", async () => {
    let count = 0;
    const feed = start(
      () => Promise.resolve(++count),
      () => 3600_000,
    );
    await vi.advanceTimersByTimeAsync(0);

    await feed.refresh();

    expect(feed.data).toBe(2);
  });

  it("s'arrête quand la tuile disparaît", async () => {
    const load = vi.fn(() => Promise.resolve("ok"));
    start(load);
    await vi.advanceTimersByTimeAsync(0);

    cleanup?.();
    cleanup = undefined;
    await vi.advanceTimersByTimeAsync(300_000);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it("recharge tout de suite quand sa clé change", async () => {
    let city = $state("Caen");
    const feed = start(
      () => Promise.resolve(`météo de ${city}`),
      () => 3600_000,
      () => city,
    );
    await vi.advanceTimersByTimeAsync(0);

    city = "Lyon";
    flushSync();
    await vi.advanceTimersByTimeAsync(0);

    expect(feed.data).toBe("météo de Lyon");
  });
});
