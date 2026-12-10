import { render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Activity } from "../dock/activity.svelte";
import NotchActivity from "./NotchActivity.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const music = (overrides: Record<string, unknown> = {}) => ({
  title: "Titre",
  artist: "Artiste",
  album: "Album",
  source: "Spotify",
  status: "playing",
  thumbnail: null,
  positionMs: 0,
  durationMs: 100_000,
  ...overrides,
});

describe("NotchActivity", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("affiche la pochette et le titre de la musique en cours", () => {
    const activity = {
      kind: "music",
      track: music({ thumbnail: "data:image/png;base64,AA==" }),
    } as unknown as NonNullable<Activity>;
    const { container } = render(NotchActivity, { props: { activity } });
    expect(container.querySelector("img.art")?.getAttribute("src")).toBe(
      "data:image/png;base64,AA==",
    );
    expect(screen.getByTitle("Titre · Artiste").textContent?.trim()).toBe("Titre");
  });

  it("met une icône à la place d'une pochette absente, et masque le titre en vertical", () => {
    const activity = { kind: "music", track: music() } as unknown as NonNullable<Activity>;
    const { container } = render(NotchActivity, { props: { activity, vertical: true } });
    expect(container.querySelector(".art.placeholder")).toBeTruthy();
    expect(screen.queryByTitle("Titre · Artiste")).toBeNull();
  });

  it("affiche l'alerte, avec son corps si elle n'a pas de titre", () => {
    const activity = {
      kind: "alert",
      alert: { app: "Claude", title: "", body: "Réponse prête" },
    } as unknown as NonNullable<Activity>;
    render(NotchActivity, { props: { activity } });
    expect(screen.getByText("Claude")).toBeTruthy();
    expect(screen.getByText("Réponse prête")).toBeTruthy();
  });

  it("affiche le temps restant d'un minuteur", () => {
    const activity = {
      kind: "timer",
      run: {
        name: "Thé",
        status: "running",
        remainingMs: 65_000,
        durationMs: 300_000,
        startedAt: Date.now(),
      },
    } as unknown as NonNullable<Activity>;
    render(NotchActivity, { props: { activity } });
    expect(screen.getByRole("timer", { name: "Thé : temps restant" })).toBeTruthy();
    expect(screen.getByText("Thé")).toBeTruthy();
  });

  it("affiche le chronomètre, sans libellé en vertical", () => {
    const activity = { kind: "stopwatch", tileId: "chrono-notch-1" } as NonNullable<Activity>;
    render(NotchActivity, { props: { activity, vertical: true } });
    expect(screen.getByRole("timer", { name: "Temps du chronomètre" })).toBeTruthy();
    expect(screen.queryByText("Chrono")).toBeNull();
  });
});
