import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import StopwatchView from "./StopwatchView.svelte";
import { stopwatchFor } from "./stopwatch.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
});

describe("StopwatchView", () => {
  it("démarre, prend des tours, met en pause, puis reprend et remet à zéro", async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const tile = "stopwatch-test-1";
    render(StopwatchView, { tile: { id: tile, kind: "timers", title: "T", size: "8x8" } } as never);

    await fireEvent.click(screen.getByRole("button", { name: "Démarrer" }));
    vi.advanceTimersByTime(2_000);
    await fireEvent.click(screen.getByRole("button", { name: "Tour" }));
    vi.advanceTimersByTime(1_000);
    await fireEvent.click(screen.getByRole("button", { name: "Pause" }));

    expect(
      screen.getByRole("timer", { name: "Temps du chronomètre" }).textContent?.trim(),
    ).toContain("3");
    expect(screen.getByRole("list", { name: "Tours" })).toBeTruthy();

    await fireEvent.click(screen.getByRole("button", { name: "Reprendre" }));
    await fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    await fireEvent.click(screen.getByRole("button", { name: "Remettre à zéro" }));
    expect(stopwatchFor(tile).running).toBe(false);
    expect(stopwatchFor(tile).laps.length).toBe(0);
  });
});
